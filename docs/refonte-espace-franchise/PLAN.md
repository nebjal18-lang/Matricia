# Refonte de l’espace franchise — plan complet (V2)

Date : 2026-12-07. Autorité : Gold Master V4 FINAL. Modèle : `docs/refonte-espace-sous-traitant/PLAN.md` (V2).
Ce plan encadre la suite des travaux franchise (lots 0 et 1 déjà commités : brouillons d’assistant `20261206120000`, tableau de bord assisté, assistant « Créer un questionnaire », `0b9bfcbc`).

Règle de ce plan : **aucune phase de code sans validation écrite de l’utilisateur sur la phase précédente.** Les lots 2 à 5 sont suspendus jusqu’à la validation de la phase 0.

## Pourquoi la refonte actuelle ne suffit pas

1. Menu réduit à 9 entrées et blocs ajoutés, mais **aucune page n’a d’objectif écrit** : on ne peut pas dire si une page est réussie.
2. Validation par **tests automatiques et audit axe**, pas par l’utilisateur à l’écran ; aucune page n’a été validée en FR/AR par lui.
3. Seuls des comptes Docker génériques ont été vus : les états **candidat**, **franchise sans réseau** et **franchise avec réseau et revenus** n’ont jamais été contrôlés.
4. Aucune maquette validée avant le code.
5. Les logiques d’argent et de réseau (invitations, attribution « amené », commission missions, relevés et versements, franchise IT) sont incomplètes ou en attente de règle, et l’écran ne le dit pas clairement.

## Phase 0 — Cadrage (validation obligatoire avant tout code)

- 0.1 Fiche objectif par page (ci-dessous).
- 0.2 Trois comptes démo seedés **en local uniquement** (Supabase Docker), jamais en production.
- 0.3 Maquette FR/AR des pages dans les trois états, servie sur un port local libre (ni 5173, ni production) ; validation de l’utilisateur à l’écran.
- 0.4 Décisions à obtenir, consignées dans `docs/DECISIONS_REQUIRED.md` (DR-005 à DR-009), sans valeur inventée.

### 0.1 Fiches objectif par page

Colonnes : objectif (une phrase) · « Où vous en êtes » · une seule action principale · état vide (pourquoi + lien qui débloque) · contenu replié sous « Comment ça marche ? » · `MAT-FUNC` couvertes.

| Menu / page | Objectif | Où vous en êtes | Action principale | État vide | Replié | MAT-FUNC |
|---|---|---|---|---|---|---|
| Candidature (`/candidature`) | Devenir franchisé | Étape du dossier (n/total), pièce manquante | Compléter la prochaine pièce | « Aucun dossier : déposez votre candidature » → formulaire | Étapes d’instruction, délais, documents demandés | 055, 056, 058 |
| Accueil | Savoir quoi faire aujourd’hui | Étapes d’activation restantes ou nombre de tâches urgentes | La tâche la plus urgente (une seule) | Franchise non activée : « Terminez l’activation » → étape suivante | Rapport mensuel, activité récente, sources indisponibles | 056, 058, 064 |
| Bibliothèque (vue d’ensemble, services, questionnaires, règles) | Construire l’offre de diagnostic de sa franchise | Nombre de services / questionnaires / règles publiés et en brouillon | Créer ou reprendre le prochain élément manquant (assistant) | « Aucun service : un client ne peut rien demander » → assistant service | Statuts de publication, versions, mode expert | 040, 041, 042, 043, 046, 055, 057 |
| Mes soumissions (`/validations`) | Faire publier ses éléments par Matricia | À corriger / en attente / validés | Corriger le plus ancien retour | « Rien en attente » → Bibliothèque | Circuit de validation, motifs de refus | 041, 052 |
| Réseau (`/fournisseurs`, invitations) | Constituer un réseau de sous-traitants et de clients | Sous-traitants actifs, invitations en attente, clients amenés | Inviter un sous-traitant (ou relancer l’invitation la plus ancienne) | « Aucun sous-traitant : vos clients n’auront pas de devis » → inviter | Attribution « amené », contrat partenaire, effet sur la commission (après DR-006) | 035, 036 |
| Demandes et relances | Qu’aucune demande client ne reste sans réponse | Demandes sans devis, en retard, relances dues | Traiter la demande la plus en retard | « Aucune demande : invitez des clients » → invitation client | Délais affichés (DR-009), règles de relance | 036, 037, 038, 039 |
| Supervision (qualité, performance) | Garder un réseau fiable | Score qualité, plans correctifs ouverts | Ouvrir le plan correctif le plus urgent | « Pas encore de données : il faut des missions terminées » → Réseau | Calcul de chaque indicateur, benchmark | 045, 047, 066 |
| Marketing | Faire connaître sa franchise localement | Campagnes actives, budget consommé | Lancer ou reprendre une campagne | « Aucune campagne » → assistant campagne | Modèles de communication, règles d’usage | 039, 044 |
| Messages | Répondre au réseau et à Matricia | Non lus | Ouvrir le plus ancien non lu | « Aucun message » (pas de tableau vide) | — | 062, 063 |
| Mon mandat (périmètre, gouvernance, documents, finance, relevés) | Connaître ses droits et être payé | Périmètre actif, documents expirant, solde droit d’entrée, dernier relevé et versement | Selon l’urgence : document à renouveler, relevé à contester, ou consulter le versement | « Aucun relevé : le premier sera émis après la première clôture » | Règle de partage applicable (version), calcul du relevé, cycle de clôture | 028, 029, 031, 032 |

Transverses à toutes les pages : 054 (mobile 360 px), 059 (FR/AR), 060 (langue), 061 (accessibilité), 067/068 (protection, détection).

### 0.2 Comptes démo locaux à seeder

| Compte | Contenu |
|---|---|
| **Candidat** | Dossier de candidature incomplet (une pièce manquante), pas de mandat |
| **Franchise active sans réseau** | Mandat signé, bibliothèque avec un brouillon d’assistant ouvert, aucune invitation, aucune demande, aucun relevé |
| **Franchise active avec réseau et revenus** | Sous-traitants et clients amenés, invitations en attente, demandes dont une en retard, plan correctif ouvert, campagne, messages non lus, relevé émis, versement partiel, droit d’entrée partiellement réglé, document expirant |

Seed par script local dédié, idempotent, sans secret ni donnée réelle. La franchise IT (Hatim Ahmitech) n’est pas seedée tant que DR-007 n’est pas tranchée.

### 0.3 Maquette

Pages réelles servies en local (Supabase Docker) sur un port libre autre que 5173, FR desktop et AR 360 px, pour les trois comptes. L’utilisateur valide page par page ; aucune capture de production.

## Phase 1 — Socle commun

- Bandeau identique en haut de chaque page : **Objectif · Où vous en êtes · Prochaine action** (un seul bouton).
- Titre de page = libellé du menu ; un seul terme par notion (« franchisé », « sous-traitant », « client »).
- État vide : une phrase « pourquoi » + un lien vers la page qui débloque ; pas de tableau, filtre ni recherche sans contenu.
- Aides longues repliées sous « Comment ça marche ? ».
- Toute action passe par un assistant (brouillon, reprise depuis l’accueil) ; mode expert en lien secondaire.
- FR/AR avec RTL natif, parcours utilisables dès 360 px, clavier et lecteur d’écran.
- Bandeau d’alerte si le mandat est suspendu ou restreint : raison, conséquence, lien pour régulariser.

## Phase 2 — Page par page

Application des fiches 0.1. Ordre : Accueil, Bibliothèque, Mes soumissions, Réseau, Demandes, Mon mandat, Supervision, Marketing, Messages.
Doublon à retirer : priorité « droit d’entrée » affichée deux fois quand le bloc d’activation est visible.

## Phase 3 — Logiques métier non traitées ou incomplètes

1. **Invitations réseau et attribution « amené »** : invitations sous-traitant et client existent ; l’attribution durable « amené par cette franchise » (qui, quand, preuve, contestation) n’est ni stockée de façon versionnée ni affichée. Prérequis de la commission V2.
2. **Commission missions V2** (`docs/finance/PROPOSITION_REGLE_COMMISSION_MISSIONS_V2.md`) : cas A à F (client et sous-traitant amenés, un seul amené, aucun, franchisé qui réalise lui-même, sous-traitant qui invite son propre client, prime d’apport unique). **Règle en attente de validation de Mme Asma** et en conflit avec la règle 50/25/25 d’`AGENTS.md` : rien n’est codé ni affiché comme acquis tant que DR-006 n’est pas close ; pourcentages ensuite versionnés et administrables.
3. **Franchise IT Hatim Ahmitech** : constat d’audit FR-1, l’opérateur IT n’est pas rattaché à un mandat franchise. La règle 50 % Hatim Ahmitech / 50 % Jalil-NEOXA / 0 % Mme Asma, sans droit d’entrée, ne peut donc pas s’appliquer à l’écran (DR-007).
4. **Relevés et versements franchise** : relevé de clôture consultable, mais l’écran n’explique ni le calcul (base distribuable, version de règle), ni la contestation, ni le statut du versement (émis, partiel, payé).
5. **Solde du droit d’entrée** : formule actuelle « principal − (paiements + retenues) + |annulations| » non validée par la Finance (DR-008) ; affichée « à valider » jusque-là.

## Phase 4 — Aide à l’exécution

Assistants restants (lots 2 à 5 suspendus) : service, règle, import CSV (validation serveur, taille limite, anti-injection de formules), correction d’un retour, invitation sous-traitant et client, relance, affectation d’une demande, checklist d’activation, commentaire et preuve de plan correctif, explication du relevé, visite de premier accès, « Besoin d’aide ? ».

## Phase 5 — Preuve et validation

- Test des 5 secondes par page : un tiers dit l’objectif et l’action suivante.
- Captures FR/AR, desktop et 360 px, pour les trois comptes ; validation de l’utilisateur page par page.
- Tests unitaires, intégration, SQL/RLS si migration (version > `20261206120000`), E2E (invitation → attribution → demande → relevé), accessibilité.
- Audit indépendant ; mise à jour de `PROJECT_STATE.md`.

## Règles de travail

- Commits locaux, sans push ; coordination prévenue à chaque commit.
- Port 5173 uniquement après « GO » ; aucune donnée ou environnement de production modifié.
- Aucun pourcentage, formule ou délai inventé : toute valeur vient d’une décision consignée.

## Avancement

| Phase | État | Commit |
|---|---|---|
| 0 Cadrage | **Validé par l’utilisateur le 2026-12-07** (« Oui, valide ») : fiches objectif, socle, comptes démo, logiques ouvertes. Non couverts : maquette 0.3 (validation à l’écran à obtenir) et décisions DR-005 à DR-009, toujours ouvertes | 8bfefa99 |
| 1 Socle | Fait : bandeau Objectif · Où vous en êtes · Prochaine action dans le shell (objectif pour les 17 pages), composants état vide et « Comment ça marche ? » ; accueil branché (statut + tâche la plus urgente). Restent pour la phase 2 : statut et action des autres pages, titres = menu, bandeau de restriction du mandat | phase 1 |
| 2 Pages (1re passe) | « Où vous en êtes » + action calculés (page-goals.ts) : bibliothèque, services, questionnaires, règles, soumissions, demandes, qualité ; statut masqué si la source est indisponible ; doublon d’action de l’accueil retiré. Restent : réseau, relances, documents, messages, marketing, mandat/finance, titres = menu, bandeau de restriction, contrôle à l’écran | phase 2a |
| 2 Pages (2e passe) | Statut + action ajoutés : réseau (inviter un sous-traitant), relances, documents (à renouveler), finance (relevés émis). Bloqués : bandeau de restriction (le mandat chargé n’expose aucun statut suspendu/restreint : source serveur à ajouter), titres = menu (passe de libellés), messages et marketing (chargeurs propres), contrôle à l’écran | phase 2b |
| Lot 2 (assistants) | Fait : « Créer un service » (catégorie, nom/description FR-AR, livrables FR-AR → `createFranchiseServiceAction`), « Créer une règle » (question Oui/Non, réponse, anomalie ou revue experte → `saveFranchiseRuleAction`, payload validé par `parseFranchiseRulePayload`), import CSV borné (20 000 caractères, 50 lignes, formules `= + - @` refusées, messages précis), étapes guidées de correction d’un retour | `99b11898`, `54f09563`, `f45d94d1`, `e741c2dd` |
| Lot 3 (réseau) | Fait : « Comment ça marche ? » sur l’invitation client, l’invitation professionnel et la politique de relance (automatique) ; effet « amené » signalé en attente de DR-005. Non fait : affectation guidée d’une demande (aucune commande d’affectation exposée à la franchise) | `eb2bcb59` |
| Lots 4-5 | Fait : solde du droit d’entrée marqué « montant provisoire, calcul à valider par la Finance » (DR-008) ; l’accueil ne répète plus les étapes d’activation dans « À faire maintenant ». Non fait : titres = menu, bandeau de restriction (statut de mandat non exposé), statut messages/marketing, visite de premier accès, rapports mensuels | `ce8af8d4` |
| Audit E2E | Fait : FR-12 (clé d’idempotence stable, `18960550`), conflit de brouillon PT409 au lieu de 40001 (migration `20261207183500`, `bfc26422`). Hors périmètre : FR-7 et FR-11 (écrans admin), FR-1 à FR-10 et FR-13 côté base (session cycle-franchise) | — |

## Contrôle visuel du 2026-12-07

Serveur local sur le port 5177 (Supabase Docker vérifié par les garde-fous P05), compte démo « franchise active sans réseau » créé par `scripts/franchise-demo/provision-franchise-demo.mjs` (identifiants dans `scripts/franchise-demo/.auth/`, ignoré par Git). Dix pages vues en FR 1280 px et AR 360 px : bandeau présent partout, aucun débordement horizontal. Défauts corrigés :

- Réseau, services, questionnaires, règles : deux boutons d’action (en-tête et bandeau) ; le bandeau ne répète plus l’action de l’en-tête.
- Réseau : « sous-traitant » / « متعامل » au lieu de « professionnel » / « مهني » du menu ; état vide qui dit pourquoi inviter.
- Barre latérale : motif décoratif qui chevauchait le texte du pied ; retiré.

Restent : comptes démo candidat et franchise avec réseau et revenus, validation de l’utilisateur page par page, titres = menu, bandeau de restriction, messages, marketing.

## Contrôle du 2026-12-08

- Contrôles : typecheck OK, lint 0 erreur (6 avertissements existants), tests web 4753 passés / 1 ignoré, worker 183 passés, pgTAP `franchise_wizard_drafts_rls` 15/15.
- Écran local (port 5177) : assistants service et règle, invitations, relances, corrections en FR 1280 px ; défaut AR 360 px trouvé et corrigé (bloc de l’assistant qui débordait) ; recapture AR bloquée par la limite de connexions de GoTrue local.

Bloqué par une décision : DR-005 (attribution « amené »), DR-006 (commission V2, validation de Mme Asma), DR-007 (rattachement IT Hatim Ahmitech), DR-008 (formule du solde du droit d’entrée), DR-009 (délais affichés).
