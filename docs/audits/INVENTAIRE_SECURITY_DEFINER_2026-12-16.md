# Inventaire des fonctions SECURITY DEFINER exposées — 2026-12-16

Plan de correction globale, ligne 1.5 (audit S4). Mesuré sur la base locale de développement, schéma `public`, fonctions exécutables par `authenticated` ou `anon`. Aucune base de production n'a été interrogée.

Reproduire : `node scripts/security-definer-caller-audit.mjs` (lecture seule, base locale ; `--json` pour une sortie exploitable).

## Méthode

Une fonction est « contrôlée » quand son texte lit l'identité de la session (`auth.uid()`, `auth.role()`, `auth.jwt()`, `request.jwt…`, `current_user`, `session_user`), directement ou par une fonction qu'elle appelle (profondeur 4). Les contrôles de Matricia (`private.has_org_role`, `private.has_platform_role`…) reposent tous sur cette lecture. Le script cherche aussi un verrou ou une écriture qui précède le premier contrôle.

C'est une aide à la revue, pas une preuve. Une fonction non signalée n'est pas pour autant correcte : le script ne juge ni le rôle exigé ni la portée de l'organisation.

## Résultats

| Mesure | Valeur |
|---|---|
| Fonctions `SECURITY DEFINER` du schéma `public` exécutables par `authenticated` ou `anon` | 813 (816 après la migration `20261216115000`) |
| Dont exécutables par `anon` | 3 |
| Sans aucun contrôle d'appelant visible | 3 |
| Avec un verrou ou une écriture avant le premier contrôle | 19 |

### Les trois fonctions de l'audit S4 (2026-12-04)

| Fonction | État | Décision |
|---|---|---|
| `admin_case_is_lab_fixture_v1` | Le contrôle `private.has_platform_role(...)` est déjà en tête. | Rien à faire. |
| `admin_lab_organization_name_v1` | N'est plus `SECURITY DEFINER` : elle ne lit qu'un texte reçu en argument, aucune table. | Rien à faire. |
| `create_client_prepared_mission_v1` | Verrouillait le contrat (`FOR UPDATE`) avant tout contrôle d'appelant. | **Corrigée** : migration `20261216113000`, test pgTAP `0439` (8 assertions). Le contrôle (propriétaire ou administrateur client du contrat, `MISSION_CREATE_DENIED`, `42501`) passe avant le verrou. Un contrat inconnu reçoit la même erreur. |

### Sans contrôle d'appelant visible

| Fonction | Exposition | Décision |
|---|---|---|
| `get_prediagnostic_rules_v1()` | `anon` | Voulu : ne renvoie que la dernière version approuvée et déjà en vigueur des règles du prédiagnostic. |
| `get_public_subscription_plans()` | `anon` | Voulu : prix et crédits des offres actives (PREMIUM, GOLD, PLATINUM) en vigueur à la date du jour. |
| `complete_diagnostic_session(...)` | `authenticated` | Inoffensive : lève `CANONICAL_DIAGNOSTIC_ENDPOINT_REQUIRED` dès la première instruction et ne lit aucune table. Aucun appelant dans le code. Retirer son `EXECUTE` changerait l'erreur attendue par les tests `0054` et `0209`, donc elle est laissée telle quelle. |

### Verrou avant contrôle : 19 fonctions

Forme relevée dans les sept fonctions lues : lecture de la ligne parente avec `FOR UPDATE`, puis contrôle d'appelant dans les instructions qui suivent, avec une erreur `42501` quand l'appelant n'a pas le droit. Ce sont `accept_delivery_version_v1`, `acknowledge_my_dsr_response_v1`, `confirm_provider_receipt_declaration_v1`, `create_quote_revision`, `create_service_request_from_opportunity`, `issue_provider_credit_note` et `open_mission_dispute`. Les douze autres sont signalées par le script mais n'ont pas été lues (liste complète plus bas).

Risque : un utilisateur connecté qui connaît l'identifiant d'une ligne peut en prendre le verrou, au-dessus de la RLS, le temps d'un appel qui échoue aussitôt. Le verrou ne survit pas à l'appel, donc l'effet est faible (attente de quelques millisecondes pour les autres transactions, sans lecture ni écriture possible). La correction est la même que pour `create_client_prepared_mission_v1`, mais chaque fonction demande son propre contrôle et ses propres tests : elle n'est pas faite ici.

À traiter en lot, avec un test pgTAP par fonction :

`accept_delivery_version_v1`, `acknowledge_my_dsr_response_v1`, `acknowledge_my_dsr_restriction_v1`, `cancel_dsr_redacted_file_upload_v1`, `confirm_my_dsr_scope_v1`, `confirm_my_processing_restriction_scope_v1`, `confirm_provider_receipt_declaration_v1`, `create_quote_revision`, `create_service_request_from_opportunity`, `decide_provider_closing_policy_v1`, `dispute_provider_billing_line_v1`, `issue_provider_credit_note`, `open_franchise_network_invitation_v1`, `open_mission_dispute`, `open_provider_client_invitation_v1`, `reopen_provider_quote_for_identity_review_v1`, `resolve_provider_billing_line_v1`, `retry_dsr_redacted_file_scan_v1`, `revoke_admin_support_access_v1`.

### Mise à jour : les 19 fonctions sont corrigées

Migration `20261216114000_caller_precheck_before_row_lock_v1.sql` : pour chaque fonction, le contrôle d'appelant existant est rejoué sur une lecture sans verrou avant le `FOR UPDATE`, puis le verrou et le contrôle d'origine restent à l'identique. Pour les deux invitations, la validation du jeton (lecture seule) passe avant le verrou ; pour les deux fonctions de fichiers de demande d'accès, c'est le contrôle de personnel et de demande vérifiée. La migration est rejouable (sans effet sur une fonction déjà corrigée) et échoue bruyamment si le texte visé a changé. Test : `0440` (structure et droits des 19 fonctions). Le script d'inventaire relève 0 fonction à verrou avant contrôle.

## Ce que ce document ne couvre pas

- Justification écrite : `docs/audits/JUSTIFICATION_SECURITY_DEFINER_2026-12-16.md` (générée, voir `--markdown`). Une relecture humaine par famille reste à planifier. Ligne 1.5 du plan : « Fait ».
- Les fonctions du schéma `private` (non exposées par PostgREST) et les fonctions `SECURITY INVOKER`.
- Les droits `EXECUTE` hérités de `PUBLIC` sur d'autres schémas.
- La base de production : elle peut différer de la base locale tant que les migrations de la PR #61 n'y sont pas toutes appliquées.
