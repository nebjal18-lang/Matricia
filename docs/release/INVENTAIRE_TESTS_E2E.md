# Inventaire des tests E2E (Playwright)

Dossier : `tests/e2e`. 136 fichiers `*.spec.ts`. Chaque test tourne en français et en arabe (RTL) ; la plupart tournent aussi en 360 px (mobile) et en bureau.
Deux familles : **action réelle** (le test saisit, envoie, puis relit la base) et **surface** (le test ouvre une page et contrôle rendu, accessibilité, isolation, absence d'erreur).

Les suites lancées par `scripts/run-local-spaces-e2e.mjs` (Docker local uniquement) sont indiquées : `business` = `--business-spaces-only`, `all` = `--all-workflows`, `franchise` = `--franchise-full-cycle`.

## 1. Actions réelles (le test saisit et envoie)

| Fichier | Ce que fait le test | Suite |
|---|---|---|
| `p25-client-provider-completion` | Le sous-traitant dépose une preuve, elle est analysée, le client accepte le livrable puis le jalon (avec commentaire et motif). Vérifie aussi que chaque surface client et sous-traitant, du diagnostic à l'acceptation, est complète. | business |
| `p31-admin-commission-rule` | L'administrateur propose une nouvelle version de la règle de commission (taux, frais, date d'effet, motif) ; elle reste en attente de validation. | business |
| `p31-franchise-rule-wizard` | Le franchisé crée une règle de diagnostic en 4 étapes (question, condition, résultat bilingue, vérification) ; le brouillon est clos. | business |
| `p31-client-offer-select` | Le client ouvre la comparaison, lance la comparaison, retient l'offre complète avec motif et confirmation ; l'offre n'est plus sélectionnable après rechargement. | business |
| `p30-remaining-surfaces` | 48 pages restantes : rendu, accessibilité, clavier ; et envoi de chaque formulaire vide pour vérifier qu'il est refusé sans plantage. | business |
| `franchise-full-cycle` | Franchise IT : candidature, activation, invitations réseau, conditions financières. | franchise |
| `local-client-journey` | Questionnaire soumis, diagnostic enregistré, demande à budget exact. | all |
| `local-linked-commercial` | Même diagnostic, même contrat, livraison soumise puis acceptée, persistés. | all |
| `local-auth-consent` | Inscription par code à 6 chiffres, consentement conservé, reprise sur une route profonde ; administrateur : e-mail puis TOTP. | local-auth |
| `local-benefit-fulfillment` | Avantage gouverné : refusé, corrigé, accepté, consommé par des acteurs indépendants. | all |
| `local-amendment-execution`, `local-contract-amendments`, `mat-func-026-contract-amendment-activation` | Avenant proposé sans réécrire le contrat signé, signé, visible des deux parties. | all |
| `local-admin-decisions`, `local-admin-ab-decisions` | L'admin traite un risque et une exception avec motif ; refus par demandeur puis autorisation par un second validateur. | all |
| `local-mat-func-032-reconciliation` | L'écran finance rapproche et écrit de vraies allocations en base. | all |
| `local-franchise-crm`, `local-franchise-followups` | CRM et relances franchise. | all |
| `local-functional-controls`, `local-notification-preferences`, `local-notification-templates`, `local-assisted-intelligence`, `local-profile-reassessment` | Projets liés, échéances, budgets, préférences de notification, modèles bilingues, analyse assistée, ré-évaluation de profil. | controls |
| `local-recurring-requests`, `local-referral-rewards`, `local-reward-rules`, `local-client-referrals`, `local-provider-favorites`, `local-provider-reputation` | Demandes récurrentes, parrainage et récompenses, favoris, réputation. | all |
| `local-questionnaire-*`, `local-question-quality`, `local-solution-*`, `local-universal-actions`, `local-diagnostic-history` | Questionnaires (préremplissage, aide, revalidation, simulation), qualité des questions, solutions à trois niveaux, actions universelles, historique des diagnostics. | all |
| `prediagnostic-domaines`, `prediagnostic-save`, `prediagnostic-rules-admin` | Prédiagnostic public adaptatif, enregistrement du résultat après connexion, règles par second administrateur. | public |
| `p06-catalog-admin` | L'administrateur du catalogue crée, rejoue, complète et soumet une version. | catalogue |
| `final-core-product`, `cross-role-functionality`, `dev-journey-dossier`, `parcours-dossier` | Messagerie dossier, comparaison gelée de deux devis, matching, capacité ; client, franchisé et sous-traitant sur la même mission ; dossier IT de la demande à la notation. | final |
| `mat-func-022` à `025`, `mat-func-028`, `mat-func-014-provider-quote-mandatory-fields` | Jalon soumis puis accepté ; liste de contrôle gelée ; décision critère par critère ; réutilisation d'un document ; devis incomplet bloqué. | all |
| `p27-automation-runtime` | Les workers échouent fermés sans secret ; le worker autorisé exécute ; le planificateur vide les pages. | all |
| `p28-financial-value-center`, `p28-reputation-checklists` | Montants exacts et séparation des organisations ; réputation et listes de contrôle publiées par l'admin. | business / all |
| `p24-marketing-completion`, `p29-marketing-workspaces` | Marketing : génération, publication, attribution ; espaces par organisation. | marketing / business |
| `p31-client-offer-select` | Le client reçoit trois devis concurrents (prix, délais, garanties), lance la comparaison, retient l'un d'eux avec motif et confirmation ; la sélection est durable après rechargement. | business |
| `p31-direct-payment-commission` | Le client déclare un paiement direct, le sous-traitant le confirme, la finance répartit la commission V2 ; la ligne sort de la file. | business |
| `p32-dispute-response` | Un litige est ouvert : le sous-traitant répond en contestant avec sa preuve, le client retrouve la réponse dans son dossier. | business |
| `p32-commission-rule-four-eyes`, `p32-subscription-plan-four-eyes` | Un premier admin propose une règle de commission ou une offre d'abonnement ; un second admin finance, en double facteur, la valide depuis son propre écran. | business |
| `p33-franchise-need-questions` | Le franchisé propose une question d'évaluation du besoin pour son territoire (deux situations, chacune liée à un service) ; un administrateur Matricia la met en ligne ; le client amené par ce franchisé la reçoit en premier dans son prédiagnostic. | business |
| `franchise-full-cycle` (étape 13) | Demande, devis, contrat, signature DEMO, mission, réception, notation, puis paiement direct, confirmation et répartition de la commission (cas E, franchise IT). | franchise-full-cycle |

## 2. Surfaces (rendu, droits, accessibilité)

| Fichier | Ce que fait le test |
|---|---|
| `authenticated-route-smoke` | Chaque route authentifiée de chaque rôle : réactive, isolée par rôle. |
| `visual-route-matrix`, `visual-dynamic-matrix` | Matrice visuelle des routes statiques et dynamiques (identifiants réels de la base). |
| `anonymous-route-boundaries`, `route-interaction-smoke`, `p19-multirole-boundaries`, `p18-marketing-franchise-tax`, `v1-critical-flows`, `v4-1-critical-flows` | Les espaces privés redirigent vers la connexion ; un rôle n'accède pas à l'espace d'un autre. |
| `p04-identity` | Connexion : sémantique RTL, clavier, validation, pas de fuite sur l'existence d'un compte, 360 px, WCAG A/AA. |
| `p05-client-compliance` | Un client ne voit que sa propre organisation ; conformité centrale réservée à l'aal2. |
| `p06-catalog`, `p20-admin-diagnostics-authenticated`, `p21-questionnaires-diagnostics`, `p22-client-portfolio`, `p22-universal-actions`, `p23-provider-quotes`, `p26-transversal-completion` | Catalogue publié, administration diagnostics, questionnaires, portefeuille client, devis fournisseur, files transversales : isolation, clavier, accessibilité. |
| `public-*`, `design-premium-public`, `cookie-preferences`, `keyboard-public-paths`, `refonte-sans-catalogue-public`, `mat-func-059/060/061` | Pages publiques : liens, formulaires sans envoi, cookies, clavier, menu mobile, parité FR/AR, texte simple, axe. |
| `mat-func-0NN-atomic-smoke` (≈ 45 fichiers), `mat-func-*-smoke` | Une fiche fonctionnelle par fichier : la route du rôle s'ouvre avec son titre attendu, FR et AR. Générés par `scripts/gen-mat-func-atomic-smokes.mjs`. |
| `parcours-*-scan`, `parcours-surfaces-*` | Balayage des surfaces à la recherche d'erreurs console ou d'affichage. |
| `admin-account-menu-geometry`, `client-diagnostic-history`, `gold-master-25-duplicate-ice` | Géométrie du menu, filtres d'historique, doublon d'ICE exigeant une décision. |

## 3. Ce qui n'est pas prouvé par une action réelle

Ouverture d'un litige par le client (exige une politique de contrat et des pièces du coffre), appel et décision du litige, avoirs (la page admin est en lecture seule ; l'émission passe par la facturation du sous-traitant), émission automatique des relevés et factures (worker), cas franchise ACC et COM, alimentation du P&L franchise par la commission. La suite `--business-spaces-only` compte 108 tests.

## 4. Lancer les tests dans un navigateur visible, au ralenti

Variables : `E2E_HEADED=1` ouvre Chromium (bureau seulement), `E2E_SLOWMO=<ms>` ralentit chaque action (600 est lisible). `E2E_ONLY_SPECS` limite le lancement ; la ligne « FAIL » finale est alors normale (le compte exact de tests n'est pas atteint) : seule la ligne « DIAGNOSTIC » compte, « exit=0 » signifiant que les tests ont passé.

```powershell
$env:E2E_HEADED="1"; $env:E2E_SLOWMO="600"; $env:E2E_ONLY_SPECS="tests/e2e/p31-client-offer-select.spec.ts"; corepack pnpm --use-node-version=22.23.5 exec node scripts/run-local-spaces-e2e.mjs --business-spaces-only
```

Le cycle complet de la franchise a ses propres réglages : `FULL_CYCLE_SLOW_MO_MS` et `FULL_CYCLE_STEP_PAUSE_MS` (lancer avec `--franchise-full-cycle`).
