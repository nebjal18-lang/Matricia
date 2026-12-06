# Rafraîchissement des preuves V1 — 2026-12-05

Autorité : Gold Master V4 FINAL. Périmètre : `MAT-FUNC-001` à `MAT-FUNC-068`. Commit rejoué : `8e01c60b` (branche `feat/ux-all-pages-audit`, PR #50).

## Ce que ce document dit et ne dit pas

- Il rejoue, sur le code actuel, les tests cités par `docs/traceability/REQUIREMENTS_COVERAGE.md` et relève leur résultat.
- Il ne change aucun statut. Le registre reste à **5/68 `VERIFIED`, 63/68 `IN_PROGRESS`**. Passer une exigence à `VERIFIED` exige une signature indépendante `APPROVED:auditeur:preuve` (contrôlée par `scripts/validate-traceability.ts`) ; l'agent qui a écrit le code ne la donne pas.
- `pnpm traceability:validate` : cohérent (76 exigences V1, références existantes).

## Résultats du rejeu

- Tests SQL (pgTAP, base Docker locale, chaque fichier en `begin … rollback`) : **55/57 fichiers verts**.
  - `0104_contract_mission_checklist_snapshot` : bloqué par l'état local, pas par le code. La base contient 32 politiques de signature `DEVELOPMENT/CONTRACT` laissées par des exécutions E2E ; le test insère la version 1 et heurte la contrainte d'unicité. À rejouer sur base vierge.
  - `0060_p14_morocco_tax_engine` (assertion 20 sur 49) : une 11ᵉ catégorie fiscale active, laissée par une fixture E2E, alors que le test en attend 10. Les 48 autres assertions passent. À rejouer sur base vierge.
- Tests unitaires cités : **5 fichiers, 46/46 verts**.
- Contrôle visuel le même jour (matrice statique et dynamique, FR/AR, 360/1280, axe) : admin 72/72, client 36/36, prestataire 44/44 pages dynamiques ; pages statiques client/admin/prestataire toutes rendues.
- Matching par région (`MAT-FUNC-018`) : nouveau test `0424_provider_region_matching_behavioral` 15/15.
- Suite E2E fonctionnelle locale (`test:e2e:local-workflows`, 64 tests) : rejouée ; seuls échecs, le smoke authentifié (hydratation du centre de pilotage, titres renommés par les refontes), corrigés puis rejoués 16/16 verts (commit `6c848603`). Matrice dynamique franchisé 40/40. Les 12 scénarios E2E historiques cités par le registre exigent l’environnement de recette hébergé et n’ont pas été rejoués.

## Écarts qui empêchent `VERIFIED`

- Signature indépendante absente pour 63 exigences.
- 11 exigences en `REVIEW_REQUIRED` dans `V1_RUNTIME_COVERAGE.json` (preuve d'exécution navigateur à refaire) : 015, 029, 030, 031, 032, 040, 044, 045, 047, 052, 067.
- Preuves exigées pour chaque exigence (`requiredEvidence`) : comportement positif, refus d'autorisation, état durable et historique, idempotence/audit/outbox, FR/AR bureau et 360 px, revue indépendante. Le rejeu SQL couvre surtout les quatre premières ; la revue indépendante reste à faire.

## Détail par exigence

| Exigence | Fonction | Registre | Acceptation | Tests SQL rejoués | Tests unitaires | E2E historiques cités |
|---|---|---|---|---|---|---|
| MAT-FUNC-001 | Passeport Matricia unique | VERIFIED | PARTIAL_EXECUTED | 3/3 verts (70 assertions) | 2 fichier(s) verts | p04-identity.spec.ts |
| MAT-FUNC-002 | Santé globale | IN_PROGRESS | PARTIAL_EXECUTED | 1/1 verts (30 assertions) | — | p21-questionnaires-diagnostics.spec.ts |
| MAT-FUNC-003 | Assistant IA | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (58 assertions) | — | — |
| MAT-FUNC-004 | Détection proactive | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (65 assertions) | — | — |
| MAT-FUNC-005 | Diagnostic continu | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (149 assertions) | — | — |
| MAT-FUNC-006 | Actions requises | IN_PROGRESS | PARTIAL_EXECUTED | 1/1 verts (32 assertions) | — | p22-universal-actions.spec.ts |
| MAT-FUNC-007 | Inbox universelle | VERIFIED | PARTIAL_EXECUTED | 1/1 verts (33 assertions) | — | final-core-product.spec.ts |
| MAT-FUNC-008 | Assistant création besoin | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (59 assertions) | — | — |
| MAT-FUNC-009 | Solutions multiples | IN_PROGRESS | PARTIAL_EXECUTED | 1/1 verts (44 assertions) | — | p21-questionnaires-diagnostics.spec.ts |
| MAT-FUNC-010 | Bundles multi-bibliothèques | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (64 assertions) | — | — |
| MAT-FUNC-011 | Mode Projet | IN_PROGRESS | PARTIAL_EXECUTED | 1/1 verts (34 assertions) | — | p22-client-portfolio.spec.ts |
| MAT-FUNC-012 | Budget annuel | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (59 assertions) | — | — |
| MAT-FUNC-013 | Comparateur intelligent | VERIFIED | PARTIAL_EXECUTED | 2/2 verts (52 assertions) | 1 fichier(s) verts | final-core-product.spec.ts |
| MAT-FUNC-014 | Complétude devis | IN_PROGRESS | PARTIAL_EXECUTED | 1/1 verts (19 assertions) | — | p23-provider-quotes.spec.ts, mat-func-014-quote-completeness-smoke.spec.ts |
| MAT-FUNC-015 | Feedback non retenus | IN_PROGRESS | REVIEW_REQUIRED | 2/2 verts (63 assertions) | — | — |
| MAT-FUNC-016 | Réputation multidimensionnelle | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (75 assertions) | — | — |
| MAT-FUNC-017 | Badges | IN_PROGRESS | PARTIAL_EXECUTED | 1/1 verts (45 assertions) | — | — |
| MAT-FUNC-018 | Matching évolutif | VERIFIED | PARTIAL_EXECUTED | 2/2 verts (58 assertions) | 2 fichier(s) verts | final-core-product.spec.ts |
| MAT-FUNC-019 | Rotation équitable | VERIFIED | PARTIAL_EXECUTED | 3/3 verts (83 assertions) | 1 fichier(s) verts | final-core-product.spec.ts |
| MAT-FUNC-020 | Capacité provider | IN_PROGRESS | PARTIAL_EXECUTED | 1/1 verts (42 assertions) | — | — |
| MAT-FUNC-021 | Calendrier central | IN_PROGRESS | PARTIAL_EXECUTED | 1/1 verts (34 assertions) | — | p22-client-portfolio.spec.ts |
| MAT-FUNC-022 | Jalons | IN_PROGRESS | PARTIAL_EXECUTED | 1/1 verts (24 assertions) | — | mat-func-p1-remaining-surface-smoke.spec.ts |
| MAT-FUNC-023 | Preuves de réalisation | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (35 assertions) | — | mat-func-023-delivery-proof-scan-smoke.spec.ts |
| MAT-FUNC-024 | Checklists | IN_PROGRESS | PARTIAL_EXECUTED | 1/2 verts (24 assertions), 1 bloqué(s) par l’état local | — | mat-func-p1-remaining-surface-smoke.spec.ts |
| MAT-FUNC-025 | Réception objective | IN_PROGRESS | PARTIAL_EXECUTED | 1/1 verts (24 assertions) | 1 fichier(s) verts | mat-func-p1-remaining-surface-smoke.spec.ts |
| MAT-FUNC-026 | Avenant rapide | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (39 assertions) | — | mat-func-p1-remaining-surface-smoke.spec.ts |
| MAT-FUNC-027 | Versionnage complet | IN_PROGRESS | PARTIAL_EXECUTED | 3/3 verts (39 assertions) | — | — |
| MAT-FUNC-028 | Coffre-fort documentaire | IN_PROGRESS | PARTIAL_EXECUTED | 1/1 verts (31 assertions) | — | p05-client-compliance.spec.ts, mat-func-p1-remaining-surface-smoke.spec.ts |
| MAT-FUNC-029 | Expirations | IN_PROGRESS | REVIEW_REQUIRED | 2/2 verts (82 assertions) | — | — |
| MAT-FUNC-030 | Centre financier unifié | IN_PROGRESS | REVIEW_REQUIRED | 2/2 verts (23 assertions) | — | — |
| MAT-FUNC-031 | Prévision commissions | IN_PROGRESS | REVIEW_REQUIRED | 1/2 verts (33 assertions), 1 bloqué(s) par l’état local | — | — |
| MAT-FUNC-032 | Rapprochement paiements | IN_PROGRESS | REVIEW_REQUIRED | 1/1 verts (33 assertions) | — | — |
| MAT-FUNC-033 | Wallet crédits | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (49 assertions) | — | — |
| MAT-FUNC-034 | Récompenses | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (75 assertions) | — | — |
| MAT-FUNC-035 | Parrainage | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (62 assertions) | — | — |
| MAT-FUNC-036 | CRM franchisé | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (53 assertions) | — | — |
| MAT-FUNC-037 | Pipeline franchisé | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (53 assertions) | — | — |
| MAT-FUNC-038 | Relances automatiques | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (58 assertions) | — | — |
| MAT-FUNC-039 | Modèles communication | IN_PROGRESS | PARTIAL_EXECUTED | 1/1 verts (40 assertions) | — | — |
| MAT-FUNC-040 | Bibliothèque modèles | IN_PROGRESS | REVIEW_REQUIRED | 1/1 verts (28 assertions) | — | — |
| MAT-FUNC-041 | IA qualité questionnaires | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (50 assertions) | — | — |
| MAT-FUNC-042 | Détection doublons | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (58 assertions) | — | — |
| MAT-FUNC-043 | Simulation questionnaire | IN_PROGRESS | PARTIAL_EXECUTED | 1/1 verts (28 assertions) | — | — |
| MAT-FUNC-044 | Analyse abandons | IN_PROGRESS | REVIEW_REQUIRED | 2/2 verts (70 assertions) | — | — |
| MAT-FUNC-045 | Benchmark anonymisé | IN_PROGRESS | REVIEW_REQUIRED | 2/2 verts (66 assertions) | — | — |
| MAT-FUNC-046 | Historique évolution | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (60 assertions) | — | — |
| MAT-FUNC-047 | ROI recommandations | IN_PROGRESS | REVIEW_REQUIRED | 2/2 verts (75 assertions) | — | — |
| MAT-FUNC-048 | Fournisseurs favoris | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (75 assertions) | — | — |
| MAT-FUNC-049 | Commander similaire | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (38 assertions) | — | — |
| MAT-FUNC-050 | Prestations récurrentes | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (38 assertions) | — | — |
| MAT-FUNC-051 | Multi-sites | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (45 assertions) | — | — |
| MAT-FUNC-052 | Approvals multi-utilisateurs | IN_PROGRESS | REVIEW_REQUIRED | 2/2 verts (56 assertions) | — | — |
| MAT-FUNC-053 | Centres de coûts | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (44 assertions) | — | — |
| MAT-FUNC-054 | Mobile | IN_PROGRESS | PARTIAL_EXECUTED | — | — | p05-client-compliance.spec.ts, p06-catalog.spec.ts |
| MAT-FUNC-055 | Autosave | IN_PROGRESS | PARTIAL_EXECUTED | 1/1 verts (119 assertions) | — | — |
| MAT-FUNC-056 | Progression | IN_PROGRESS | PARTIAL_EXECUTED | — | — | p21-questionnaires-diagnostics.spec.ts |
| MAT-FUNC-057 | Préremplissage | IN_PROGRESS | PARTIAL_EXECUTED | 1/1 verts (10 assertions) | — | — |
| MAT-FUNC-058 | Aide contextuelle | IN_PROGRESS | PARTIAL_EXECUTED | — | — | p05-client-compliance.spec.ts |
| MAT-FUNC-059 | FR/AR | IN_PROGRESS | PARTIAL_EXECUTED | — | — | p05-client-compliance.spec.ts, p21-questionnaires-diagnostics.spec.ts |
| MAT-FUNC-060 | Langage simplifié | IN_PROGRESS | PARTIAL_EXECUTED | — | — | public-experience.spec.ts |
| MAT-FUNC-061 | Accessibilité | IN_PROGRESS | PARTIAL_EXECUTED | — | — | p05-client-compliance.spec.ts |
| MAT-FUNC-062 | Centre économies | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (75 assertions) | — | — |
| MAT-FUNC-063 | Préférences notifications | IN_PROGRESS | PARTIAL_EXECUTED | 1/1 verts (40 assertions) | — | — |
| MAT-FUNC-064 | Résumé franchisé | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (77 assertions) | — | — |
| MAT-FUNC-065 | Résumé exécutif admin | IN_PROGRESS | PARTIAL_EXECUTED | 1/1 verts (32 assertions) | — | — |
| MAT-FUNC-066 | Moteur exceptions | IN_PROGRESS | PARTIAL_EXECUTED | 1/2 verts (32 assertions), 1 bloqué(s) par l’état local | — | — |
| MAT-FUNC-067 | Protection contournement | IN_PROGRESS | REVIEW_REQUIRED | 2/2 verts (77 assertions) | — | — |
| MAT-FUNC-068 | Détection abus | IN_PROGRESS | PARTIAL_EXECUTED | 2/2 verts (44 assertions) | — | — |

## Prochaine étape

2. Rejouer `0060` et `0104` sur une base vierge.
3. Audit indépendant (agent ou personne distincte du code) exigence par exigence ; seules ses signatures `APPROVED:…` font passer une ligne à `VERIFIED`.
