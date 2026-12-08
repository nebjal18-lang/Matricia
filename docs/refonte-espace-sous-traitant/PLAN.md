# Refonte de l’espace sous-traitant — plan complet (V2)

Date : 2026-12-06. Autorité : Gold Master V4 FINAL. Remplace l’approche de la première refonte (commits b56703bf → 4836345c), qui n’a pas atteint le résultat attendu.

## Pourquoi la première refonte n’a pas abouti

1. Menus réorganisés et blocs ajoutés sans objectif écrit par page.
2. Validation par tests automatiques, pas par l’utilisateur à l’écran.
3. Seul le compte démo non qualifié a été vu : la vue « activité » n’a jamais été contrôlée.
4. Aucune maquette validée avant le code.
5. Le cycle financier (commission, TVA, facture Matricia, paiement, restriction) existe côté serveur mais reste caché ou incomplet à l’écran.

Règle de ce plan : **aucune phase de code sans validation écrite de l’utilisateur sur la phase précédente.**

## Phase 0 — Cadrage (validation obligatoire avant tout code)

- 0.1 Fiche objectif par page : objectif en une phrase, chiffre ou statut affiché, action principale, contenu de l’état vide, contenu replié, exigences `MAT-FUNC` couvertes.
- 0.2 Trois comptes démo seedés en local : **nouveau** (dossier incomplet), **qualifié sans activité**, **actif** (demandes, devis, missions, factures client, relevé et facture Matricia, paiement partiel, échéance dépassée, documents expirant, messages).
- 0.3 Maquette cliquable des six pages dans les trois états, FR et AR. Validation de l’utilisateur.
- 0.4 Décisions à obtenir de Finance / direction (consignées dans `docs/DECISIONS_REQUIRED.md`) :
  - RIB Matricia et format de la référence de virement à afficher ;
  - règle de retenue à la source applicable au sous-traitant ;
  - délai de réponse à une demande et délai de réponse en litige affichés.

## Phase 1 — Socle commun

- Bandeau identique en haut de chaque page : **Objectif · Où vous en êtes · Prochaine action** (un seul bouton).
- Titre de page = libellé du menu. Un seul terme : « sous-traitant ».
- Règle d’état vide : une phrase « pourquoi » + un lien vers la page qui débloque ; pas de tableau, filtre ni recherche sans contenu.
- Aides longues repliées sous « Comment ça marche ? ».
- Onglets de « Mon entreprise » sans débordement (retour à la ligne ou liste sur mobile).
- Retrait de l’image décorative de la barre latérale.
- **Bandeau d’alerte global** si le compte est restreint (`FINANCIAL_RESTRICTED`, qualité, conformité) : raison, conséquence (plus de nouvelles demandes, missions en cours conservées), lien pour régulariser.

## Phase 2 — Page par page

| Page | Objectif | Où vous en êtes | Action principale |
|---|---|---|---|
| Accueil | Savoir quoi faire aujourd’hui | Étapes restantes ou tâches urgentes | La tâche la plus urgente |
| Demandes & devis | Gagner des missions | Demandes à répondre (avec délai), devis en attente | Répondre à la plus urgente |
| Missions | Livrer et faire valider | Missions en cours, livrables à remettre | Remettre le prochain livrable |
| Argent | Être payé et payer Matricia | À encaisser / dû à Matricia + échéance | Selon l’urgence : payer Matricia ou facturer |
| Messages | Répondre aux clients | Non lus | Ouvrir le plus ancien non lu |
| Mon entreprise | Être accepté et le rester | Dossier %, contrat, documents expirant | Prochaine étape du dossier |

### Page Argent — deux colonnes

**« Mes clients me doivent »**
- Factures clients émises, échéances, encaissements.
- Déclarer un encaissement client (déclenche la commission).
- Créer une facture client préremplie depuis la mission réceptionnée et le devis accepté.

**« Je dois à Matricia »**
- Montant dû, échéance, jours restants.
- RIB et référence de virement (après décision 0.4).
- Bouton **« J’ai payé »** : montant, date, référence, justificatif → déclaration en attente de validation Finance.
- Accès direct : pré-relevé, relevé officiel, facture Matricia (PDF), échéancier, historique des paiements.

### Cycle mensuel expliqué (Gold Master §20.7)

Frise visible dans Argent avec l’étape en cours :
pré-relevé → contestation possible jusqu’à la date affichée → relevé officiel + facture → 7 jours pour payer → rappels J+4, J+6, J+7 → restriction à J+8.
Rappels : Matricia ne prélève jamais ; un paiement partiel ne repousse pas l’échéance ; un échéancier approuvé ne couvre que son montant.

## Phase 3 — Fiscalité en clair

- Ligne de commission : HT / TVA / TTC avec le taux et sa source (moteur fiscal, jamais codé en dur).
- Pénalité contractuelle : ligne séparée, nature et traitement fiscal expliqués.
- Avoir : raison et lien vers la facture remplacée.
- Identité fiscale : ICE, IF, RC requis avant facturation ; alerte et lien vers Identité si manquant.
- Factures client : aide sur les mentions obligatoires marocaines et le taux applicable.
- Retenue à la source : affichage selon la décision 0.4.

## Phase 4 — Aide à l’exécution des tâches

1. Facture client préremplie (mission + devis).
2. Checklist par mission : critères de réception, preuves obligatoires par service, jalons.
3. Réception : critère refusé et quoi corriger.
4. Travaux supplémentaires : « c’est un avenant, pas une faute » + bouton avenant.
5. Litiges : procédure contradictoire, délai de réponse, conséquences d’une non-conformité confirmée (pénalité, commission due, perte et réaffectation de la mission).
6. Documents : services débloqués par chaque document, motif de refus, rappel avant expiration.
7. Questionnaire : explication par question.
8. Contrat partenaire : comment signer et délai.
9. Demandes : raison si rien n’arrive (régions, services, disponibilité, contrat, restriction) ; position et motif de refus d’un devis ; score de complétude avant envoi.
10. Calendrier unique des échéances (devis, missions, factures, documents).
11. Réputation : calcul de chaque critère et comment progresser.
12. Préférences de notifications : immédiat / résumé / désactivé par catégorie.

## Phase 5 — Bugs constatés en production

- Compteur d’étapes faux : le contrat partenaire n’est pas compté.
- Ordre illogique : questionnaire « fait » avant les services.
- Secteur vide dans l’identité entreprise.
- Disponibilité dupliquée entre « Services et disponibilité » et « Préférences ».
- Libellés « Consultations » / « Facturation » différents des menus.

## Phase 6 — Preuve et validation

- **Test des 5 secondes** par page : un tiers dit l’objectif et l’action suivante.
- Captures FR/AR, desktop et 360 px, pour les trois comptes démo ; validation de l’utilisateur page par page.
- Tests unitaires, intégration, SQL/RLS si migration, E2E du cycle financier (encaissement → pré-relevé → contestation → facture → « J’ai payé » → validation → levée de restriction), accessibilité.
- Audit indépendant ; mise à jour de `PROJECT_STATE.md`.

## Règles de travail

- Commits locaux, sans push ; coordination prévenue à chaque commit.
- Port 5173 uniquement après « GO ».
- Aucune donnée ou environnement de production modifié.

## Avancement (2026-12-06)

| Phase | État | Commit |
|---|---|---|
| 0 Cadrage | **Validé par l’utilisateur le 2026-12-07** (« Oui, valide », relayé par la coordination) : objectifs par page, bandeau Objectif · Où vous en êtes · Prochaine action, Argent en deux colonnes. Non couverts par cette validation : maquette 0.3 (validation à l’écran à obtenir, pages réelles servies en local sur le port 5174) et décisions Finance 0.4 (RIB, référence de virement, retenue à la source, délais affichés), toujours ouvertes | — |
| 1 Socle | Fait : titre = menu, objectif, « où vous en êtes » + action, alerte de restriction, onglets à la ligne, image retirée | c9fd1e9a |
| 2 Pages | Argent en deux colonnes + cycle mensuel + « J’ai payé » (comptes comptables présélectionnés) ; demandes, devis et messagerie vides allégés ; liens vers formulaires repliés qui les ouvrent | suivant |
| 3 Fiscalité | HT/TVA/TTC et source du taux expliqués, pénalité séparée, ICE/IF reliés à l’identité ; RIB et retenue en attente de décision | suivant |
| 4 Aide | Raison « pas de demande » (régions, disponibilité, contrat) ; « Comment ça marche ? » mission, avenant, litige, contrat partenaire ; conseils par section | suivant |
| 5 Bugs | Contrat compté dans les étapes ; questionnaire jamais fait avant les services | c9fd1e9a |
| 6 Preuve | Contrôle visuel local (2026-12-07, port 5174, Supabase Docker) : 6 pages FR desktop, AR 360 px ; défauts corrigés (voir ci-dessous) ; validation utilisateur page par page à faire | suivant |

Fait depuis (2026-12-08, non validé à l’écran) :

- Encaissement client prérempli depuis la mission (reste à encaisser par mission, lien « Déclarer un encaissement »).
- Documents requis pour être accepté (pièce juridique, fiscale, assurance) : état, expiration et motif de refus de Matricia.
- Checklist par mission : déjà en place (critères, preuves exigées, décisions et motif de correction) ; tiret factice des jalons sans date retiré.
- Calendrier unique : déjà en place (Missions › Planning : demandes, devis, jalons, documents, factures).
- Réputation : « Comment votre réputation est calculée » (poids et mesure réels de chaque critère, comment progresser).
- Entreprise : raison sociale, secteur et activité lus depuis l’identité juridique ; lien pour renseigner un secteur manquant.
- Préférences : la disponibilité, les modalités et les zones ne sont plus en double ; renvoi vers « Services et disponibilité ».
- Accueil : le cadre « À faire maintenant » n’est plus affiché quand il n’y a rien à faire (le bandeau le dit déjà).
- Missions : à moins de 560 px, chaque ligne du tableau devient une carte ; plus de défilement horizontal à 360 px.

Reste à faire : documents requis par service (seuls les trois documents d’entrée communs sont listés), aide par question du questionnaire, test E2E du cycle financier (session E2E), compteur de messages non lus côté serveur, validation à l’écran par l’utilisateur.

## Contrôle visuel du 2026-12-07

Compte de test local rattaché à deux sous-traitants Docker (qualifié sans activité ; dossier en cours avec une mission terminée). Défauts trouvés et corrigés :

- Accueil : le bandeau « Où vous en êtes » n’apparaissait jamais (identifiant d’entreprise lu avec « &workspace=provider » collé).
- Mon dossier : le bandeau disait « dossier complet » alors que la carte affichait 5 étapes sur 6 (questionnaire non lu par l’accueil).
- Messages : pas de sélecteur d’entreprise, bouton « Ouvrir » vers la même page, accroche hors sujet, trois colonnes vides ; ajout du statut « Où vous en êtes ».
- Argent : liens de la colonne Matricia alignés à droite et coupés en pleine phrase ; liste, check-list et rapprochement vides affichés sans facture.
- Demandes et Missions : deux boutons identiques (bandeau et carte vide).
- Titres : « Consultations », « Facturation », « Missions & livrables » ajoutés au nom du menu ; « Espace prestataire » remplacé par « Espace sous-traitant ».

Restent ouverts : pas de compteur de messages non lus côté serveur. Corrigés le 2026-12-08 : secteur vide, cadre « À faire maintenant » répété, tableau des missions à 360 px.
