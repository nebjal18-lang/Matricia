# Plan de correction globale — technique et commercial

Date : 2026-12-12. Statut : **proposé**, non démarré.

Ce plan regroupe tout ce qui empêche Matricia de fonctionner et de se vendre au Maroc. Il s'appuie sur :
- `docs/audits/AUDIT_MISE_EN_PRODUCTION_2026-12-08.md` (constats N, G, S, B, U, D, A) ;
- `docs/DECISIONS_REQUIRED.md` (DR-001 à DR-009) ;
- `docs/strategie/ANALYSE_STRATEGIQUE_COMMERCIALE_MAROC_2026-12-12.md` ;
- la revue de la facturation sous-traitant (Gold Master §20.7).

Il **ne remplace pas** `docs/plans/PLAN_RESOLUTION_AUDIT_PROD_2026-12-08.md` (branche `feat/ux-all-pages-audit`), qui couvre l'audit écran par écran. Les lots UX ci-dessous y renvoient.

Règles qui s'appliquent à toutes les phases (`AGENTS.md`) :
- aucune écriture en production par un agent ; les migrations à appliquer en prod sont fournies à l'utilisateur ;
- aucun secret dans Git, les logs ou les rapports ;
- montants en unités mineures, taux et règles fiscales versionnés en administration, jamais en dur ;
- une branche ou un worktree par domaine, un seul propriétaire en écriture par fichier ;
- CI verte obligatoire avant toute fusion.

Légende des responsables : **Associés** (Jalil-NEOXA, Mme Asma), **Finance**, **Juridique**, **Dev** (agents ou développeurs), **Utilisateur prod** (seule personne autorisée à agir en production).

---

## Phase 0 — Décisions des associés (bloquante)

Sans ces décisions, les phases 2, 3 et 8 ne peuvent pas aboutir. Elles ne demandent aucun code.

**Mise à jour du 2026-12-12 :** le fondateur a délégué ces choix. Les valeurs retenues sont dans `docs/decisions/DECISIONS_LANCEMENT_MAROC_2026-12-12.md`. Restent **à fournir ou à valider par vous** : D-04 (identité légale), D-05 (RIB), la validation de Mme Asma (D-01), les montants de droits d'entrée, les avis juridique et fiscal, et les comptes externes. La colonne « Décision » ci-dessous garde le libellé d'origine ; la valeur retenue est dans le registre.

| Réf. | Décision | Responsable | Débloque |
|---|---|---|---|
| D-01 | Valider par écrit la règle de commission V2 ou la remplacer par un barème par bibliothèque (proposition dans l'analyse stratégique §5) ; mettre à jour Gold Master et `AGENTS.md` (DR-006, constat N3) | Associés | Phase 2, recrutement franchise |
| D-02 | Accès client : garder l'abonnement obligatoire après 30 jours, ou passer à un niveau gratuit permanent plus trois plans payants | Associés | Phase 3, Phase 6 |
| D-03 | Prix publiables des plans (DR-002) | Associés, Finance | Phase 3 |
| D-04 | Identité légale réelle de l'éditeur (raison sociale, RC, ICE, IF, adresse, capital, directeur de publication) | Associés, Juridique | Phase 3 (constat N5) |
| D-05 | RIB de Matricia par devise et format de la référence de virement | Finance | Phase 2 (G1) |
| D-06 | Retenue à la source sur les commissions facturées aux sous-traitants : applicable ou non, taux, justificatif | Finance, fiscaliste | Phase 2 |
| D-07 | Formule officielle du solde du droit d'entrée (DR-008) et délais affichés aux franchisés (DR-009) | Finance | Phase 2 |
| D-08 | Rattachement de la franchise IT à Hatim Ahmitech : organisation, mandat, date (DR-007) | Associés | Phase 2, Phase 8 |
| D-09 | Règle d'attribution « amené par » : qui fait foi, durée, contestation (DR-005) | Associés | Phase 4 |
| D-10 | Mode administrateur unique (N4, D1 du plan UX) : recommandation, le désactiver | Associés | Phase 1 |
| D-11 | Données démo en production (D3 du plan UX) : masquer par défaut (fait côté admin) ou purger (irréversible) | Associés | Phase 1 |
| D-12 | Périmètre de lancement : **décidé le 2026-12-12 — trois bibliothèques : `ACC` (comptabilité, fiscalité et finance), `COM` (communication, marketing et création) et `IT` (informatique, cybersécurité et data)**, parce que leurs contenus et intervenants sont déjà prêts. Reste à confirmer la ville (recommandation : Casablanca) | Associés | Phase 6, Phase 8 |
| D-13 | Prestataire de signature électronique en production et niveau exigé par type de contrat (DR-001) ; vérifier l'agrément DGSSI pour la signature qualifiée (loi 43-20) | Juridique | Phase 5 |
| D-14 | Texte versionné du contrat partenaire sous-traitant | Juridique | Phase 5 |

---

## Phase 1 — Stabiliser : CI et sécurité

Objectif : une base saine avant d'ajouter quoi que ce soit. Vérifier d'abord, pour chaque point, s'il a été corrigé depuis le 2026-12-08.

| Réf. | Action | Responsable | Fait quand |
|---|---|---|---|
| 1.1 | Débloquer la CI : test `0423_set_based_read_policies` (N1) ; code d'erreur des brouillons franchise `40001` → code métier (N2) | Dev | Job `database` vert sur la branche par défaut |
| 1.2 | Imposer une CI verte avant fusion (protection de branche) | Utilisateur | Plus aucune PR fusionnée en rouge |
| 1.3 | Rendre impossible la connexion automatique démo en production, Admin AAL2 compris (S1, `demo-access.ts`) | Dev | Aucune variable d'environnement ne peut l'activer en production ; test qui le prouve |
| 1.4 | Retirer l'exécution de `reset_demo_workspace_v1` et `reset_demo_box_network_v1` au rôle `authenticated` (S2) | Dev | pgTAP qui prouve le refus |
| 1.5 | Ajouter un contrôle d'appelant aux 10 fonctions `SECURITY DEFINER` signalées (S4) ; inventorier et réduire les 808 fonctions exécutables par `authenticated` | Dev | Liste revue ; chaque fonction exposée justifiée et testée Lot des 19 fonctions à verrou avant contrôle : corrigé par la migration `20261216114000` (contrôle d'appelant rejoué sur une lecture sans verrou, avant le `FOR UPDATE` ; même erreur et même SQLSTATE), test pgTAP `0440` (58 assertions) ; 45 fichiers pgTAP existants qui appellent ces fonctions rejoués en local, 0 régression (seul 0352 garde ses 2 échecs de résidu local connus) ; le script d'inventaire signale maintenant 0 fonction à verrou avant contrôle. Reste la justification écrite des 813 fonctions. |
| 1.6 | Supprimer `script-src 'unsafe-inline'` du CSP de production (S6), avec nonces | Dev | En-tête vérifié en production |
| 1.7 | Appliquer D-10 (mode administrateur unique) | Dev | Double validation testée |
| 1.8 | Séparer le code et les données démo de la logique admin (S3, `?fixtures=1`) | Dev | Aucun chemin démo dans les écrans de production |
| 1.9 | Vérifier en production que les migrations qui modifient un corps de fonction par `replace()` ont bien été appliquées (risque CRLF) : exécuter `docs/operations/LECTURE_SEULE_CRLF_FONCTIONS_PROD_2026-12-08.sql` (présent sur la branche `feat/ux-all-pages-audit`, commit `5fdb5e4f`) | Utilisateur prod | Résultat communiqué ; correctifs fournis si besoin |
| 1.10 | Isoler les tests : les E2E ne doivent plus laisser de données qui cassent pgTAP (cas `0114`, erreur 23505) | Dev | Suites rejouables dans n'importe quel ordre |

---

## Phase 2 — Fermer le cycle de l'argent

Objectif : chaque dirham dû à Matricia peut être facturé, encaissé, rapproché et réparti.

| Réf. | Action | Responsable | Fait quand |
|---|---|---|---|
| 2.1 | Configurer le RIB et la référence de virement (D-05) dans l'administration ; les afficher sur facture et dans l'espace sous-traitant | Dev, Finance | Facture de commission avec RIB réel |
| 2.2 | Rendre la commission encaissable : appelant et écran pour `record_provider_commission_receipt` (G1), avec rapprochement | Dev | Parcours E2E : mission payée → commission facturée → paiement déclaré → rapproché |
| 2.3 | Faire alimenter le P&L franchise par les commissions (G2, `FRANCHISE_NATIVE_REVENUE_RECONCILIATION_REQUIRED`) | Dev | Répartition franchisé / NEOXA / Mme Asma calculée sur un cas réel de test |
| 2.4 | Saisir la règle de commission validée (D-01) comme nouvelle version administrable, avec taux par bibliothèque si décidé | Dev, Finance | Écran Finance › Règle de commission ; aucune valeur en dur |
| 2.5 | Passage automatique `FINANCIAL_RESTRICTED` à l'impayé et réactivation automatique au paiement intégral (écart Gold Master §20.7) | Dev | pgTAP sur J+8 et réactivation |
| 2.6 | Isolation par période dans la clôture mensuelle : une période en erreur ne doit pas annuler les autres périodes du même sous-traitant | Dev | pgTAP avec deux périodes dont une en échec |
| 2.7 | Réécrire `run_provider_billing_scheduler_v1` en une seule définition lisible (`create or replace` complet), au lieu des remplacements de texte successifs | Dev | Définition unique, tests `0347` verts |
| 2.8 | Retenue à la source sur commissions (D-06), droit d'entrée (D-07), franchise IT (D-08) | Dev | Selon décisions, testé |
| 2.9 | Prouver CMI et PayPal en sandbox (abonnements, webhooks) | Dev, Utilisateur | Paiement sandbox de bout en bout |

---

## Phase 3 — Offre et site public

Objectif : un visiteur comprend l'offre, voit les prix et fait confiance. Les détails écran par écran sont dans le plan UX du 2026-12-08.

| Réf. | Action | Responsable | Fait quand |
|---|---|---|---|
| 3.1 | Identité légale réelle dans l'administration ; plus aucune mention « identité fictive » en production (N5) | Utilisateur prod, Dev | Mentions légales réelles en ligne |
| 3.2 | Publier les plans et prix (D-02, D-03) sur `/fr/abonnements` et `/ar/...` (B5/U6) | Dev | Prix visibles HT et TTC, TVA via moteur fiscal |
| 3.3 | Deux portes d'entrée : « Trouver un prestataire » et « Proposer mes services » ; franchise en page secondaire (U2) | Dev | Vocabulaire unique : « prestataire » |
| 3.4 | Retirer le catalogue public des services (U1) | Dev | `/fr/services` sans liste du catalogue |
| 3.5 | Un seul gabarit visuel public (D1) ; supprimer `Segoe Script` (D3) ; réparer l'assistant d'inscription dans `/fr/fournisseur` (D5) | Dev | Audit visuel 360 px et 1440 px, FR et AR |
| 3.6 | 404 et page d'erreur en FR et AR, racine comprise (B1/B2) ; titres d'onglet cohérents (B4) | Dev | Test E2E sur une URL inconnue |
| 3.7 | Contact : adresse, téléphone, e-mail (U5) ; corriger « Des bonnes rencontres » (U7) ; masquer « Validations externes V4.1 » et « Modules V4.1 » (U3) | Dev | Relu en FR et AR |
| 3.8 | Promesse simple sur l'accueil, sans « 10 bibliothèques » ni « 200 services » | Associés, Dev | Texte validé |

---

## Phase 4 — Faire tourner la marketplace

Objectif : un prestataire inscrit reçoit vite des demandes ; un client reçoit des devis.

| Réf. | Action | Responsable | Fait quand |
|---|---|---|---|
| 4.1 | Matching sur la capacité par service et non sur la disponibilité globale (G3) | Dev | pgTAP : prestataire éligible par service retenu |
| 4.2 | Écran admin pour lever `RESTRICTED` / `REVIEW` d'un nouveau sous-traitant (G4), puis levée automatique quand la checklist de conformité est complète | Dev | Plus aucun recours à une commande SQL |
| 4.3 | Audit et Event Outbox sur les candidatures franchise (G5) | Dev | `audit_events` et `event_outbox` écrits, testés |
| 4.4 | Attribution « amené par » durable et versionnée (D-09) | Dev | Figée à l'acceptation de l'invitation |
| 4.5 | Écran « Inviter mon client » côté sous-traitant, e-mail par le worker, page d'acceptation client (reste noté dans `PROJECT_STATE.md`) | Dev | Parcours E2E complet |
| 4.6 | Délai de revue d'un dossier sous-traitant annoncé et suivi (par exemple 48 h) | Associés, Dev | Indicateur visible en admin |

---

## Phase 5 — Conformité marocaine (différenciants)

Objectif : transformer les obligations de 2025-2026 en arguments de vente. Chaque règle fiscale passe par le moteur fiscal versionné.

| Réf. | Action | Responsable | Fait quand |
|---|---|---|---|
| 5.1 | Facture électronique : suivre le décret d'application ; préparer l'émission UBL/XML des factures Matricia et la connexion à la plateforme DGI | Dev, Juridique | Facture de test validée sur l'environnement DGI, dès qu'il est ouvert |
| 5.2 | Suivi de la retenue à la source des auto-entrepreneurs : cumul annuel par client, alerte au seuil, net affiché | Dev, fiscaliste | Règle versionnée ; test au seuil |
| 5.3 | Suivi des délais de paiement (loi 69-21) par mission et export de l'état à déclarer | Dev | Export vérifié par un comptable |
| 5.4 | Passeport fournisseur « prêt marchés publics » : pièces attendues, expirations, export du dossier | Dev, Juridique | Liste des pièces validée par un juriste |
| 5.5 | Signature électronique réelle (D-13, D-14) avec un prestataire conforme à la loi 43-20 | Dev, Juridique | Contrat signé de bout en bout en sandbox puis en production |
| 5.6 | CNDP (loi 09-08) : déclarations et autorisation de transfert selon l'hébergement (DR-004) | Juridique | Récépissés CNDP |
| 5.7 | Canal WhatsApp Business pour relances et alertes, en plus de l'e-mail | Dev, Utilisateur | Compte validé par Meta ; préférences par catégorie respectées |

---

## Phase 6 — Simplifier le produit pour le lancement

Objectif : montrer moins, mais que tout fonctionne. Rien n'est supprimé du code ; les fonctions sont masquées par configuration.

| Réf. | Action | Responsable | Fait quand |
|---|---|---|---|
| 6.1 | Activer seulement `ACC`, `COM` et `IT` (D-12) ; vérifier pour chacune que questionnaires, règles, anomalies, services, checklists et preuves sont complets en FR et AR, et qu'un franchisé ou responsable est rattaché | Dev, Admin | Les 7 autres bibliothèques invisibles pour clients et prestataires ; les 3 actives passent un parcours E2E complet (diagnostic → devis → mission → facture) |
| 6.2 | Masquer au lancement : assistant IA, crédits et wallet, Boxes, récompenses, bundles, benchmark, ROI, centre d'économies (liste dans l'analyse stratégique §3) | Dev | Aucun bouton inactif ni écran vide visible |
| 6.3 | Si D-02 = niveau gratuit : nouvelle version de la règle d'abonnement, sans casser les clients en essai | Dev | Migration et tests de transition |
| 6.4 | Les 68 fonctions passent de `PARTIAL_EXECUTED` à prouvées, en commençant par celles du parcours principal | Dev | `PROJECT_STATE.md` à jour avec preuves |

---

## Phase 7 — Preuves avant production

| Réf. | Action | Responsable | Fait quand |
|---|---|---|---|
| 7.1 | Remise réelle des e-mails (Resend, SMTP Auth) | Utilisateur, Dev | E-mail reçu sur un domaine vérifié |
| 7.2 | Worker sur Railway et ClamAV : `/readiness` sain | Utilisateur, Dev | Contrôle à distance |
| 7.3 | Restauration de sauvegarde testée, plan d'incident (DR-004) | Utilisateur | Procès-verbal daté |
| 7.4 | Test d'intrusion externe | Prestataire externe | Rapport, failles critiques corrigées |
| 7.5 | E2E par rôle sur les parcours critiques, accessibilité, 360 px | Dev | Suites vertes |
| 7.6 | Audit indépendant (agent ou personne distinct du code audité) | Audit | Aucun P0 ouvert |
| 7.7 | Liste des migrations à appliquer en production, fournie à l'utilisateur | Dev → Utilisateur prod | Appliquées par l'utilisateur, vérifiées |
| 7.8 | Mise à jour de `docs/progress/PROJECT_STATE.md` | Dev | Traçabilité et résultats de tests |

---

## Phase 8 — Lancement pilote

| Réf. | Action | Responsable | Fait quand |
|---|---|---|---|
| 8.1 | Recruter, par bibliothèque, environ 10 prestataires vérifiés (30 au total) et 50 clients à Casablanca, en `ACC`, `COM` et `IT` | Associés, franchisés | Comptes vérifiés ; au moins 10 prestataires éligibles par bibliothèque pour viser 10 devis par consultation |
| 8.2 | Signer 5 experts-comptables apporteurs (parrainage) ; ils prescrivent aussi `COM` et `IT` à leurs clients | Associés | Conventions signées |
| 8.3 | Missions d'entrée : `ACC` — facture électronique 2026, dossier de prime TPME, délais de paiement ; `COM` — identité visuelle, site web, présence réseaux sociaux ; `IT` — audit cyber de base, infogérance, passage au cloud | Associés, franchisés | Services publiés en interne |
| 8.3 bis | Offre croisée : un client qui lance une mission `ACC` se voit proposer le diagnostic `COM` et `IT` (même passeport, aucune ressaisie) | Dev, Associés | Taux de clients actifs sur 2 bibliothèques mesuré |
| 8.4 | Se faire référencer auprès de Maroc PME (PACTE TPME), DigiTPME, CRI, chambres de commerce | Associés | Premier contact établi |
| 8.5 | Mesurer chaque semaine : consultation → mission, devis reçus par consultation, commission encaissée / facturée, deuxième mission, gratuit → payant, délai du premier devis | Associés | Tableau de bord admin |
| 8.6 | Au jour 90 : ajuster prix et taux par nouvelle version ; décider l'ouverture d'autres bibliothèques et franchises | Associés | Décision écrite |

---

## Dette technique (en continu, après la phase 1)

| Réf. | Action |
|---|---|
| T-1 | Arrêter la modification de fonctions SQL par `replace(pg_get_functiondef(...))` ; écrire des définitions complètes et lisibles |
| T-2 | Découper les écrans géants (`franchise/screens/spaces/boards.tsx`, 1 628 lignes) et le code minifié à la main (A1) |
| T-3 | Une seule orchestration des tâches planifiées (A1–A7 : double cron) |
| T-4 | Étudier une migration de référence (baseline) pour réduire les 658 migrations |
| T-5 | Worker : redondance ou file de tâches durable au-delà d'un seul processus `setInterval` |

---

## Ordre et parallélisme

1. **Phase 0** démarre tout de suite, en parallèle de la phase 1.
2. **Phase 1** d'abord, côté code : rien d'autre n'est fusionné tant que la CI n'est pas verte.
3. **Phases 2, 3 et 4** en parallèle, chacune sur sa branche, dès que leurs décisions sont prises. Fichiers distincts : finance (2), public (3), matching et onboarding (4).
4. **Phases 5 et 6** ensuite ; 5.1 dépend de la publication du décret.
5. **Phase 7** avant toute ouverture au public.
6. **Phase 8** pendant 90 jours, puis décision.

## Ce qui reste à la main de l'utilisateur
- Toute action en production (migrations, données, comptes, variables d'environnement).
- Les décisions de la phase 0.
- Les comptes externes : CMI, PayPal, Resend, prestataire de signature, WhatsApp Business, DGI.

---
## État d'avancement (fin de session du 2026-12-12)

Légende : **Fait** = code et tests verts en local ; **Partiel** ; **Non traité** ; **Utilisateur** = action qui ne peut pas venir du code. Mise à jour après rétablissement de Docker : les trois migrations SQL de la session ont été appliquées sur la base locale et leurs tests pgTAP (0432, 0433, 0434) passent dans un clone isolé jetable. Rien n'a été appliqué en production.

| Réf. | État | Détail |
|---|---|---|
| 1.1 | **Vérifié sur la PR 61** | Les 5 contrôles de la PR sont verts : `quality`, `browser-public` et `database` (reset de la base puis suite pgTAP complète en clone isolé, 11 min), plus les deux contrôles Vercel. Le correctif de `0423` et le code des brouillons franchise ne bloquent donc plus sur cette branche. À confirmer sur la branche par défaut après fusion. |
| 1.2 | Utilisateur | Protection de branche GitHub. |
| 1.3 | **Fait** | La session Administrateur sans mot de passe est fermée en production (bouton masqué, action serveur refusée). Les autres profils démo restent derrière les deux variables, vides en production. |
| 1.4 | Décidé : non appliqué | Les deux fonctions sont déjà protégées : environnement DEVELOPMENT ou STAGING seulement (le test 0405 prouve le refus en PRODUCTION), rôle administrateur et AAL2. Le test 0412 exige explicitement le droit `authenticated` sur `reset_demo_box_network_v1`. Le retirer demande une migration et la modification de ce test, à faire avec Docker. |
| 1.5 | **Fait** (classification automatique ; revue humaine par lot à planifier) | Inventaire reproductible (`scripts/security-definer-caller-audit.mjs`, base locale, lecture seule) : 813 fonctions `SECURITY DEFINER` exposées, 3 sans contrôle d'appelant visible (deux voulues pour `anon`, une inoffensive) ; résultats dans `docs/audits/INVENTAIRE_SECURITY_DEFINER_2026-12-16.md`. Des trois fonctions de l'audit S4, une seule restait en défaut (`create_client_prepared_mission_v1` verrouillait le contrat avant tout contrôle) : migration `20261216113000`, test `0439` (8 assertions). Les 19 fonctions qui verrouillaient leur ligne parente avant le contrôle sont corrigées (migration `20261216114000`, test `0440`, 58 assertions). Justification écrite : `docs/audits/JUSTIFICATION_SECURITY_DEFINER_2026-12-16.md`, générée par `node scripts/security-definer-caller-audit.mjs --markdown` (816 fonctions après la migration 10) : raison d'être du mode SECURITY DEFINER (tables fermées par RLS, autorisation côté serveur), famille de contrôle d'appelant de chaque fonction (plateforme, franchise, organisation, session), écritures directes, `search_path` fixé pour 816 sur 816, aucun verrou ni écriture avant le contrôle, et les quatre exceptions justifiées une par une (trois `anon` voulues, une pierre tombale). Limite : la famille est repérée dans le texte SQL, ce qui prouve qu'un contrôle existe et non qu'il est suffisant ; une relecture humaine, par lot de familles, reste à planifier avant l'audit indépendant (7.6). |
| 1.6 | Décidé : non appliqué | Les nonces imposent le rendu dynamique de toutes les pages publiques (fin du statique, TTFB plus long sur mobile). La surface est déjà réduite : 3 usages de `dangerouslySetInnerHTML`, contenu statique ou échappé. À mesurer en phase 7. |
| 1.7 | **Fait** (pgTAP 0432 vert) | Existant : 1 à 30 jours par activation, AAL2, motif, arrêt dès qu'un second gouverneur existe, audit et événement outbox. Ajouté : plafond absolu de 90 jours depuis la première activation (migration `20261212100000`, pgTAP `0432`, message FR/AR). Reste : notification aux deux associés. La migration est appliquée en local et le test 0432 passe en clone isolé. |
| 1.8 | **Fait** (preuve par test) | Analyse : `?fixtures=1` ne charge aucune donnée de démonstration ; il montre à un administrateur connecté les lignes de recette (noms `e2e_`, `lot…`, « synthétique ») déjà présentes en base, masquées par défaut. Les surcouches de démonstration de l'administration (`modules/admin/data/spaces/demo-*.ts` et `wholesale/demo-network.ts`) passent toutes par la porte `isDemoAccessEnabled` : fermée sans `MATRICIA_DEMO_ACCESS_ENABLED=true` et, en production, sans `MATRICIA_DEMO_PRODUCTION_ACCESS_ENABLED=true` en plus. Test `demo-production-gate.test.ts` (5 tests) : portes fermées sans réglage, en production avec un seul réglage, et si l'environnement n'est pas nommé ; aucun écran ne contourne la porte. Limite : le code de démonstration reste dans le paquet livré, hors d'atteinte à l'exécution mais pas retiré ; l'enlever demande un refactor d'une quinzaine de fichiers, non fait. |
| 1.8, 1.10 | Non traité | |
| 1.9 | Utilisateur | Lecture seule en production. |
| 2.1 | **Fait côté code** (SQL testé) | Le RIB n'existait nulle part : champs « Banque », « Titulaire », « RIB » (24 chiffres) et « IBAN » (contrôle modulo 97, doit finir par le RIB) ajoutés à la configuration d'entreprise gouvernée (migration `20261216100000`, pgTAP `0437` : 12 sur 12 ; double validation, audit et version existants). Affichés aux prestataires dans Facturation (Factures Matricia, Commissions, Échéancier), en FR et AR, avec la règle de référence « numéro de facture » ; l'écran dit que rien n'est publié tant qu'aucune version n'est approuvée. Limites : le RIB ne figure pas sur le PDF des factures, car l'identité d'émetteur y est figée par la politique de facturation (changer cela touche les documents immuables et le rendu PDF) ; le contrôle de format ne prouve pas l'existence du compte. Reste à saisir le vrai RIB et à le faire approuver (procédure `docs/operations/SAISIE_ADMIN_LANCEMENT_2026-12-12.md`, section 4). |
| 2.2 | **Déjà couvert** par la chaîne existante | Le sous-traitant déclare son paiement (`recordPayment`), la finance indépendante le revoit et le rapproche (`reconcilePayment`, `recordAdminPayment`, `reconcileAdminPayment`), avec avoirs, plans de paiement et dossiers de recouvrement. `record_provider_commission_receipt` (réservée au service, `p_confirmation_verified`) reste sans appelant : elle est faite pour une source vérifiée automatique (retour CMI ou fichier bancaire) et dépend donc de 2.9. |
| 2.3 | **Bloqué sur décision** | Le pont du P&L franchise n'est pas livré ; la session commission V2 l'a examiné et s'est arrêtée sur trois points (détail dans `docs/finance/REGLE_COMMISSION_MISSIONS_V2_IMPLEMENTATION.md` de sa branche, section « Points ouverts »). 1) Montant à poster : la part franchisé V2 ou la commission nette entière ? Si c'est la part, la clôture du P&L (50/25/25) la partagerait une seconde fois. 2) Aucun journal financier ne prouve aujourd'hui l'encaissement d'une commission. 3) La validation écrite de Mme Asma est toujours attendue. Décision des associés requise avant tout code. |
| 2.4 | **Fait côté code** (autre session) | Écran Finance › Règle de commission, propositions et décisions versionnées. Reste la saisie des taux et la validation de Mme Asma. |
| 2.6, 2.7 | **Fait** (SQL testé) | Migration `20261212110000` : une sous-transaction par période, définition unique du planificateur de clôture, corps vérifié identique hors isolation. Test pgTAP `0433` : 4 assertions échouent avec l'ancienne fonction, 11 passent ; les tests existants 0347, 0356, 0359 et 0360 restent verts. |
| 2.8 | Décidé, rien à coder | D-06 : pas de retenue à la source au lancement (avis de fiscaliste sous 30 jours). D-07 : formule du solde du droit d'entrée à faire relire par l'expert-comptable avant publication. D-08 : création du mandat Hatim Ahmitech (donnée à saisir, pas de code). |
| 2.5 | **Fait** (SQL testé) | Migration `20261212120000` : une facture échue avec solde place le sous-traitant en `FINANCIAL_RESTRICTED` (statut financier, statut global, audit SYSTEM, Event Outbox) ; le paiement intégral lève la restriction immédiatement (déclencheur sur les allocations) ; passage horaire pg_cron en rattrapage. Une décision humaine de restriction n'est jamais levée ni promue. Test `0434` : 21 assertions, 2 échouent si la garde humaine est neutralisée. Migration `20261216110000` : le sous-traitant est averti (dans l'application et par courriel, FR et AR, catégorie `BILLING_CRITICAL` obligatoire) à la restriction et à la levée, par la file de notifications existante (événements `ProviderFinancialHoldAppliedV1` et `ProviderFinancialHoldReleasedV1` consommés par `app/api/internal/outbox`). Destinataires : membres actifs à l'adresse confirmée avec un rôle propriétaire, gestionnaire ou comptabilité. Rejeu sans doublon (clé liée à la restriction). Pas d'annonce de levée tant qu'une restriction humaine reste en vigueur. Test `0438` : 18 assertions. |
| 2.9 | Utilisateur | Comptes CMI et PayPal. |
| 3.1 | Utilisateur | Identité légale à saisir (guide fourni). |
| 3.2 | Partiel | La page affiche les offres publiées ; il faut les saisir et les approuver (guide fourni). Niveau gratuit : voir 6.3. |
| 3.3 | Décidé : non appliqué | « Entreprises » et « Professionnels » sont déjà les deux portes. La franchise reste dans la navigation : un test d'alignement impose la maquette 00 (Design Authority Version A). |
| 3.4 | **Fait** | `/services` ne montre que les domaines ouverts, et la page `/catalogue` (liste des bibliothèques, recherche, fiche d'un service) applique le même filtre depuis 6.1 : seules ACC, COM et IT sont servies tant que `MATRICIA_PUBLIC_LIBRARIES` n'ouvre rien d'autre (tests `modules/shared/lib/catalogue/model.test.ts`). |
| 3.5 | **Fait** (limites) | Assistant d'inscription fournisseur (D5) : le tableau à trois colonnes était imbriqué dans une carte étroite, d'où des libellés coupés à 87 px et des boutons qui débordaient ; il occupe maintenant toute la largeur (trois colonnes au-delà de 56 rem de conteneur, une seule en dessous), les libellés de domaine passent à la ligne au lieu d'être tronqués, et les boutons d'action sortent des colonnes (pile pleine largeur à 360 px). Vérifié dans le navigateur : 1440 px en français, 360 px en arabe, sans débordement ni libellé coupé. Gabarit visuel (D1) : en-tête et pied de page partagés sur toutes les pages publiques mesurées (10 routes) ; l'accueil perd sa police à empattement (police sans empattement partagée, avec glyphes arabes, D3) et ses boutons corail ; le bouton « Créer un compte » de l'en-tête est bleu partout, y compris sur l'accueil et le diagnostic (dégradé retiré). Tests : `design-consistency.test.ts` (3), assistant (1 de plus). Limites assumées : l'en-tête reste transparent sur la photo de l'accueil et dans le tunnel de diagnostic, qui garde son pied de page compact (mode concentré voulu par la spécification) ; le corail reste une couleur d'accent (surtitres, mots clés) ; les écrans connectés `client-experience.css` et `diagnostic-connected.css` gardent encore une police à empattement, hors périmètre public ; pas de revue visuelle complète à 360 px des 10 pages. |
| 3.6 | **Fait** (limite sur les titres) | 404 racine et erreur globale en FR et AR, testées. La 404 d'une adresse `/ar/...` qui passe par `notFound()` (par exemple un service inconnu) s'affichait en français : elle suit maintenant la langue de l'adresse (`app/[locale]/locale-not-found.tsx`, test dédié, vérifié dans le navigateur en FR et en AR). Titres d'onglet bilingues pour la 404 racine et l'erreur globale. Limite : Next.js n'accepte `metadata` que sur la 404 racine, donc la 404 d'un segment `[locale]` et les erreurs de l'espace client et de l'administration gardent le titre de la page en cours ; la réponse HTTP d'une 404 émise après le début du flux reste 200 (comportement documenté de Next.js, avec `noindex` injecté). |
| 3.7 | **Fait** | Contact lu dans la configuration d'entreprise approuvée (e-mail, téléphone, adresse, WhatsApp), faute corrigée, « V4.1 » retiré des libellés administrateur. |
| 3.8 | Partiel | Plus de « 200 services » ni « 10 bibliothèques » dans les textes publics. La promesse en une phrase reste à valider par les associés. |
| 4.1 | **Déjà couvert** | La règle d'éligibilité unique (`provider_service_eligibility_snapshot`) lit d'abord la capacité déclarée pour le service, puis la capacité globale. La disponibilité globale du tableau de bord reste volontairement un interrupteur de pause générale (`CAPACITY_UNAVAILABLE`) : un sous-traitant en pause ne reçoit aucune demande. Aucun changement. |
| 4.3 | **Fait** (SQL testé) | Migration `20261212130000` : un déclencheur sur `franchise_application_events` (écrit par les neuf fonctions qui font avancer une candidature) crée une ligne `audit_events` et un événement `FranchiseApplicationStatusChangedV1` par changement de statut, sans donnée personnelle du candidat. Test `0435` : 9 assertions, 6 échouent sans le déclencheur. |
| 4.4 | **Fait sur une autre branche, hors de cette PR** | Livré par la session commission V2 dans le commit `82ae2137` de la branche `claude/commission-regle-v2-69d39d`, **non poussé au moment de la rédaction** : migration `20261216120000` (durée de 24 mois et délai de contestation de 15 jours versionnés et datés ; cas de commission déterminé à la date du paiement ; contestation et décision par la direction financière, auditées, publiées dans l'Event Outbox), écran `/administration/finance/attributions`. Tests annoncés par cette session : pgTAP `0428` 25/25, `0426` 51/51, `0427` 15/15 ; vitest 4768 réussis, lint sans erreur. Je n'ai pas rejoué ces tests ; la branche n'est pas dans la PR #61. |
| 4.5 | **Déjà livré** (E2E navigateur non fait) | Écran sous-traitant `/sous-traitant/inviter-client` (FR/AR, suivi des invitations), consommateur du worker `PROVIDER_CLIENT_INVITATION` (courriel par l'Event Outbox, lien signé HMAC, seul le hash est stocké) et page d'acceptation `/invitation-prestataire` existent depuis le 2026-12-06 (`PROJECT_STATE.md`) ; la ligne « Reste » de ce plan était périmée. Revérifié le 2026-12-13 : pgTAP `0427` 15 sur 15 (base locale), vitest du consommateur, de l'action client et de la route Outbox (110 tests) et du dispatcher worker (23 tests) verts. Reste le critère « parcours E2E complet » : aucun test Playwright ne couvre ce parcours (il demande une session sous-traitant avec MFA, une origine HTTPS et un transport de courriel). |
| 4.6 | **Fait** (SQL testé) | Migration `20261213100000` : colonne `provider_profiles.review_requested_at`, posée par un déclencheur serveur quand le dossier entre en revue (première soumission ou nouvelle soumission après refus) et conservée tant qu'il y reste ; une écriture de l'appelant ne la modifie pas. Les dossiers déjà en revue avant la migration n'ont pas de date : la lecture retombe sur `updated_at`, sans réécrire de ligne. Délai annoncé (version en vigueur, voir ci-dessous) : écran admin « Validation société » avec indicateur par dossier (dans le délai, échéance proche à 75 %, délai dépassé), phrase de synthèse de la file et dossiers en retard en tête, FR et AR, état écrit en toutes lettres ; l'accueil du sous-traitant annonce « Délai annoncé : 48 h » quand son dossier est complet. Test pgTAP `0436` (11 assertions), tests unitaires du calcul, de l'écran et du dépôt de données. **Jours ouvrés, administrable, alerte** (migration `20261216115000`) : table versionnée `provider_review_sla_versions_v1` (jamais modifiée ni supprimée : un changement ajoute une version), valeur initiale 2 jours ouvrés, alerte d'échéance proche à 75 %, jours fériés saisis par l'administrateur (les fêtes mobiles ne sont pas codées) ; calendrier lundi à vendredi, fuseau Africa/Casablanca, calcul réutilisé de `private.dispute_business_deadline_v1` ; changement réservé à SUPER_ADMIN et MATRICIA_ADMIN par `set_provider_review_sla_v1` (audité, idempotent) ; l'échéance de chaque dossier est calculée par la base (`list_provider_review_deadlines_v1`, RLS appliquée) et l'écran « Validation société » et l'accueil du sous-traitant (« Délai annoncé : 2 jours ouvrés ») la lisent, sans valeur codée côté web. **Alerte** : `sweep_admin_exceptions` ouvre un élément de travail `admin_work_items` (file EXCEPTIONS, priorité HIGH, source EXCEPTION) par dossier dont l'échéance est dépassée, sans doublon ; une nouvelle soumission ouvre un nouvel élément. Tests : pgTAP `0441` (32 assertions), tests unitaires du calcul, de la synthèse, de l'écran, du dépôt de données et de l'accueil. Limites : l'alerte s'ouvre quand un administrateur lance le balayage des exceptions (bouton du centre de commande), pas par une tâche planifiée, car `open_admin_work_item` exige un utilisateur ; jours fériés vides tant que l'administrateur ne les saisit pas ; changement de délai sans double validation. **Fermeture automatique et écran** : migration `20261216116000` : à chaque balayage, toute alerte `PROVIDER_REVIEW_OVERDUE` encore ouverte dont le dossier a été décidé (cause `DECIDED`) ou dont l'échéance n'est plus dépassée après un allongement du délai (cause `DEADLINE_MOVED`) est résolue (code `PROVIDER_REVIEW_AUTO_CLOSED`, événement de l'élément, audit `admin.work_item.auto_resolved`, événement sortant `AdminWorkItemResolvedV1`, acteur = l'administrateur qui lance le balayage) ; une alerte d'une organisation archivée par fusion n'est pas touchée ; une nouvelle période de revue a une autre clé et obtient sa propre alerte ; test pgTAP `0442` (24 assertions). Écran : bloc « Délai de revue annoncé » dans « Validation société », visible de SUPER_ADMIN et MATRICIA_ADMIN seulement, FR et AR, jours ouvrés, seuil, jours fériés (une date par ligne), motif obligatoire ; nouvelle version à chaque enregistrement, clé d'idempotence dérivée du contenu et de la version en vigueur (un double envoi ne crée pas deux versions) ; tests de l'action (4) et du formulaire (4). Non vérifié dans le navigateur : l'écran exige une session administrateur avec double authentification. |
| 4.2 | **Fait** (levée automatique écartée) | Écran de décision de restriction dans la carte société : imposer ou lever, motif, preuves, version de règle, FR et AR, testé. Décision : pas de levée automatique. Lever une restriction de conformité reste un acte d'un administrateur, avec motif, preuves et version de règle ; une checklist complète ne dit pas qu'elle est juste. À reconsidérer avec la conformité (phase 5) si le volume de dossiers l'exige. |
| 5.1 à 5.7 | Non traité | Dépendent de textes officiels, de juristes ou de comptes externes. |
| 6.1 | Partiel | Le public, le catalogue connecté (`/catalogue`, liste, recherche, fiche service) et le choix de services du prestataire ne montrent que ACC, COM et IT (variable `MATRICIA_PUBLIC_LIBRARIES`, ALL pour tout ouvrir ; code partagé `modules/shared/lib/catalogue/launch-libraries.ts`). Limites : administration et franchises voient tout ; le filtre masque les choix mais n'est pas une barrière d'autorisation (une demande de service forgée vers une bibliothèque fermée reste soumise à la revue admin) ; les données déjà créées (services déjà demandés, diagnostics, questionnaires en cours) restent visibles ; complétude mesurée le 16/12 (`docs/catalogue/COMPLETUDE_FR_AR_ACC_COM_IT_2026-12-16.md`, script `scripts/catalogue-launch-coverage.mjs`) : FR complet (60 services, 1 800 questions), noms arabes de services présents mais validés par personne (0 / 60), sous-catégories 23 / 24, questions 0 / 1 800 en arabe (l'import de base recopie le français). Lancement retenu : interface et noms en arabe, questionnaires en français. Reste à vérifier sur base alimentée : règles, textes d'anomalies, checklists, rattachement franchisé, parcours de bout en bout. |
| 6.2 | **Fait** | Crédits, Boxes (et avantages liés), récompenses (et suivi de parrainage client) et favoris sont gelés côté client : absents du menu, des onglets Finances, de la section abonnement et de l’accueil, et leurs routes répondent 404. Réglage `MATRICIA_OPEN_FEATURES` (CREDITS, REWARDS, FAVORITES, ou ALL ; vide = gelé). Rien n’est supprimé et l’administration reste ouverte. Les E2E ouvrent tout par défaut. Non gelés : l’écran « Solutions recommandées » (`/client/diagnostics/solutions`, bundles et références anonymisées) fait partie du parcours diagnostic puis devis, donc le geler demande une décision de parcours ; assistant IA, détection proactive, benchmark et centre d’économies n’ont pas été cherchés écran par écran. Le ROI vit dans Récompenses et est gelé avec elle. |
| 6.3, 6.4 | Non traité | |

Vérification pgTAP de fin de session : 55 fichiers touchant les zones modifiées (facturation, rapprochements, profils de matching, restrictions, mode administrateur unique, candidatures franchise) ont été exécutés à blanc, chacun dans sa transaction annulée. 51 passent intégralement, dont 0347, 0356, 0359, 0360, 0425, 0426, 0429 à 0431 et les nouveaux 0432 à 0435. Les 4 autres (0352, 0353, 0355b, 0355c) échouent uniquement sur des assertions « nombre de lignes = 0 » contre des restes de la base locale partagée (10 missions et 3 fils de messages laissés par d'autres sessions de test) : la source « propre » exigée par le lanceur isolé ne l'est plus. Le test 0227 (clé étrangère de devis) échoue lui aussi sur cette base locale. Preuve de référence : le job CI `database` de la PR 61, qui fait `supabase db reset` puis rejoue toute la suite pgTAP en clone isolé, passe en 11 minutes sur cette branche, nouveaux tests 0432 à 0435 compris. La suite complète n'a pas été rejouée en local, car `db reset` est interdit par la consigne de la session mère.

Prochaine étape recommandée : décision des associés sur le montant posté pour 2.3 (4.4 est livré sur la branche commission V2, à pousser et fusionner) ; 6.1 (faire valider les 60 noms arabes ; vérifier règles, anomalies et parcours de bout en bout sur une base alimentée) ; un test Playwright du parcours « Inviter mon client » (4.5) ; 2.9 et la phase 5 dépendent de comptes et d'avis externes.
