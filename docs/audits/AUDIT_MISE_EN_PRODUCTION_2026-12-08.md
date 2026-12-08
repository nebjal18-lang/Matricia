# Audit de mise en production — mise à jour du 2026-12-08

Version analysée : branche par défaut `codex/audit-final-2026-09-15`, commit `898eb4e7`. Elle compte 105 commits de plus que l'audit du 2026-12-04 (`docs/audits/AUDIT_MISE_EN_PRODUCTION_2026-12-04.md`). Ce document liste ce qui est **corrigé**, ce qui **reste**, et ce qui est **nouveau**.

## Ce qui a été exécuté

| Vérification | Résultat |
|---|---|
| `pnpm typecheck` | OK |
| `pnpm lint` | OK, 6 avertissements (variables inutilisées) |
| `pnpm test`, tous les packages | **OK** : web 4 764 tests réussis (1 ignoré), worker 184, packages 100 % |
| 649 migrations sur Postgres Supabase 17 vierge | **OK**, toutes appliquées |
| Tests SQL pgTAP (416 fichiers) en local | 397 OK, 19 KO. **2 vrais bugs** (ci-dessous) ; les 17 autres dépendent de l'environnement (scanner de bac à sable, nom de base, catalogue chargé) et passent dans la CI |
| CI GitHub sur `898eb4e7` | **ROUGE** : le job `database` échoue sur `0423_set_based_read_policies`. La PR #53 a été fusionnée avec la CI rouge |
| Crawl Playwright de 24 routes publiques FR/AR, en 1440 px et 360 px, avec axe-core WCAG 2 A/AA | 0 violation d'accessibilité, 0 débordement horizontal |
| Audit SQL du schéma | RLS active sur 691/691 tables, 0 droit `anon`, 0 écriture directe, 0 `float` |

**Non vérifié** :
- les espaces connectés dans un navigateur (revus par le code et via les E2E de l'équipe) ;
- le déploiement Vercel réel ;
- les intégrations réelles : CMI/PayPal, Resend, YouSign, ClamAV.

---

## 1. Nouveaux problèmes (introduits depuis le 2026-12-04)

| # | Prio | Problème | Où | Correction |
|---|---|---|---|---|
| N1 | **P0** | **CI rouge sur la branche par défaut.** Le test attend 18 politiques franchise « set-based », mais la migration des brouillons d'assistant franchise en ajoute une 19ᵉ (`franchise_wizard_drafts_owner_read`). Comme la CI s'arrête au premier échec, **aucun test SQL après le n° 0423 n'a tourné sur GitHub**. | `supabase/tests/0423_set_based_read_policies.test.sql:33` | Passer l'attente à 19. Rendre la CI SQL obligatoire (protection de branche) pour empêcher toute fusion en rouge. |
| N2 | **P1** | **Mauvais code d'erreur sur les brouillons franchise.** `save_franchise_wizard_draft_v1` et `close_franchise_wizard_draft_v1` signalent le conflit métier avec `errcode='40001'` (échec de sérialisation). Les clients Postgres et PostgREST relancent automatiquement ce code, d'où des boucles de nouvelles tentatives au lieu d'afficher le conflit. Le test `business_conflict_http_contract` échoue pour cette raison. | `supabase/migrations/20261206120000_franchise_wizard_drafts_v1.sql` | Nouvelle migration qui remplace `40001` par `PT409`. |
| N3 | **P0** | **Règle de commission V2 auto-approuvée par migration.** La migration insère la règle **avec une décision `APPROVED`** (`decided_by` NULL) en vigueur depuis le 2026-12-06, alors que son commentaire dit « validation Mme Asma-Matricia en attente ». La gouvernance à quatre yeux est donc contournée sur une règle financière. `AGENTS.md` décrit bien cette règle V2 (elle remplace le 50/25/25 pour la commission des missions), mais il précise lui aussi « validation de Mme Asma en attente » : la règle ne devrait donc pas être en vigueur. | `supabase/migrations/20261206130000_mission_commission_rule_v2.sql:532-546` | Insérer la règle **en proposition** (sans décision) et la faire approuver dans l'admin (Finance › Règle de commission) par les deux associés, avec une trace. |
| N4 | P1 | **Mode « admin unique » sans fin.** `enable_single_admin_bootstrap_v1` permet au seul gouverneur de **s'auto-approuver** offres, politiques d'avantages et Box pendant 30 jours, **renouvelables sans limite**. Le mécanisme est journalisé et exige le MFA, mais il annule durablement la règle des quatre yeux. | `supabase/migrations/20261206090000_single_admin_bootstrap_v1.sql` | Plafonner le nombre total d'activations, ou exiger un second administrateur avant le lancement. Rendre visible l'alerte « auto-approbations » dans le tableau de bord. |
| N5 | **P0** | **Mentions légales avec une identité fictive.** Tant que l'entreprise n'a pas saisi ses informations dans l'admin, le site public affiche « Matricia Exemple SARL (identité fictive) », « RC Casablanca 000000 · ICE 000000000000000 (exemple) », un e-mail `@matricia.invalid` et « Hébergeur Exemple (fictif) ». C'est contraire à la règle « aucun placeholder », et juridiquement invalide en production. | `apps/web/modules/public/data/legal/publication.ts:19-31` | En production, interdire le repli sur l'exemple : bloquer le déploiement, ou afficher « en cours de publication » sans fausses données. Saisir la vraie identité dans Administration → Configuration → Votre entreprise avant l'ouverture. |

## 2. Manques produit consignés par les propres tests E2E de l'équipe

Le test `tests/e2e/franchise-full-cycle.spec.ts` (fonction `recordGap`) et `supabase/tests/franchise_full_cycle_amounts.test.sql` (assertions « GAP ») décrivent explicitement des parcours V1 **qui ne marchent pas de bout en bout** :

| # | Prio | Manque | Conséquence |
|---|---|---|---|
| G1 | **P0** | **Les commissions ne peuvent pas être payées.** `record_provider_commission_receipt` (MISSION_RECEIPT) est réservé au `service_role` et n'a aucun appelant. Il n'existe pas de passerelle de paiement pour une facture de commission. | Le flux d'argent principal de la plateforme (commission sur mission) n'est pas utilisable. |
| G2 | **P0** | **Une commission n'alimente pas le P&L franchise** : `post_franchise_pnl_entry` exige `FRANCHISE_NATIVE_REVENUE_RECONCILIATION_REQUIRED`. | Le partage franchisé / Jalil-NEOXA / Mme Asma ne peut pas être produit à partir des missions réelles. |
| G3 | **P0** | **Le matching exclut des prestataires éligibles.** Le matching exige la disponibilité *globale* du prestataire, alors que l'éligibilité se contente de la capacité déclarée par service, d'où l'erreur `CAPACITY_UNAVAILABLE`. | Un client peut ne recevoir aucune proposition alors que des prestataires qualifiés existent. |
| G4 | P1 | **Aucun écran admin** ne lève les restrictions par défaut d'un nouveau sous-traitant (`financial_status RESTRICTED`, `quality_status REVIEW`). Seule la commande SQL `decide_provider_restriction` le permet. | Un sous-traitant qualifié reste bloqué sans intervention technique. |
| G5 | P1 | **Candidature franchise sans audit** : soumission, revue et liaison d'organisation n'écrivent ni `audit_events` ni `event_outbox`. | Contraire à la règle « toute action sensible auditée et émise via l'Event Outbox ». |
| G6 | P2 | Les invitations réseau restent `QUEUED` sans origine https. | Normal en local ; à vérifier sur l'environnement de staging https. |

## 3. Suivi des constats du 2026-12-04

### Corrigés
- Le texte « Hors film 1→11 » de l'admin est remplacé par « Rôle de cette page ».
- La phrase orpheline « L'aperçu ci-dessous est illustratif » a disparu de `/fr/entreprises`.
- La page de connexion a maintenant un texte blanc lisible sur la photo.
- Les titres H1 sont agrandis sur Entreprises, Contact, Professionnels et Franchise.
- Le diagnostic public commence maintenant par « Quel est votre souci principal ? » (parcours par domaine).

### Toujours présents
| Réf. | Prio | Constat |
|---|---|---|
| S1 | **P0** | « Connexion automatique » (dont **Admin AAL2 sans mot de passe**) toujours activable en production via `MATRICIA_DEMO_PRODUCTION_ACCESS_ENABLED` (`apps/web/modules/shared/lib/demo-access.ts`). |
| S2 | **P0** | `reset_demo_workspace_v1` et `reset_demo_box_network_v1` toujours exécutables par `authenticated`. Il reste 10 migrations de démo. |
| S3 | P1 | Code et données démo toujours mêlés à la logique admin (wholesale, supervision, command-center, `?fixtures=1`). |
| S4 | P1 | 10 fonctions SECURITY DEFINER sans contrôle d'appelant (dont `admin_case_is_lab_fixture_v1`). Il y a maintenant **808** fonctions SECURITY DEFINER exécutables par `authenticated` (790 le 2026-12-04). |
| S6 | P1 | CSP de production avec `script-src 'unsafe-inline'`. |
| B1/B2 | **P0** | La 404 est toujours celle de Next.js **en anglais**, sur `/fr/...` comme sur `/ar/...`. Pas de `app/not-found.tsx` ni de `global-error.tsx` à la racine. |
| B4 | P1 | Titres d'onglet incohérents : `/fr/inscription` a le titre de l'accueil, le suffixe « \| Matricia » manque sur la moitié des pages, la marque AR alterne. |
| B5/U6 | P1 | `/fr/abonnements` n'affiche toujours **aucun prix**. |
| U1 | **P0** | `/fr/services` a toujours pour titre « 200 services organisés dans 10 bibliothèques actives » et liste le catalogue avec des descriptions identiques (contraire à `docs/refonte-sans-catalogue/`). Même chose en AR. |
| U2 | **P0** | Toujours trop de portes d'entrée, avec un vocabulaire Professionnel / Sous-traitant / Fournisseur qui varie. |
| U3 | P1 | « Validations externes V4.1 » et « Modules V4.1 » toujours visibles dans l'admin. |
| U5 | P1 | Contact : toujours ni adresse, ni téléphone, ni e-mail. |
| U7 | P1 | Faute « **Des** bonnes rencontres » toujours présente (3 fichiers). |
| D1 | **P0** | Toujours deux identités visuelles : l'accueil (sombre, CTA rouges, titres serif) contre les autres pages (beige, CTA bleus). Le diagnostic et la connexion ont toujours leurs propres en-têtes et pieds de page. |
| D3 | P1 | Police cursive `Segoe Script` toujours utilisée (2 fichiers). |
| D5 | P1 | L'assistant d'inscription est toujours écrasé dans `/fr/fournisseur` (libellés tronqués, bouton « J'ai déjà un compte » qui déborde). |
| A1–A7 | P2 | Dette inchangée : code minifié à la main, fichiers d'écran énormes, routes fourre-tout, **649 migrations** (635 auparavant), double orchestration cron, dépôt lourd. |

## 4. Ordre de traitement recommandé

1. **Débloquer la CI** : N1 (une ligne), puis N2. Imposer une CI verte avant toute fusion.
2. **Sécurité** : S1, S2.
3. **Juridique et argent** : N5 (vraie identité légale), N3 (faire valider la règle V2 par les deux associés), G1, G2, G3.
4. **Expérience publique** : B1/B2 (404), D1 (un seul gabarit public), U1/U2 (catalogue et portes d'entrée), U7 (faute).
5. Le reste des P1, puis la dette P2.
