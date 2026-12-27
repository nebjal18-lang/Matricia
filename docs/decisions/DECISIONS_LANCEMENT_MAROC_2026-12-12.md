# Décisions de lancement — marché marocain

Date : 2026-12-12. Statut : **décisions prises par délégation du fondateur (Jalil-NEOXA)**, qui a demandé de retenir les choix les plus favorables au succès au Maroc.

Base : `docs/strategie/ANALYSE_STRATEGIQUE_COMMERCIALE_MAROC_2026-12-12.md` et `docs/plans/PLAN_CORRECTION_GLOBALE_2026-12-12.md` (phase 0, réf. D-01 à D-14).

## Portée de cette délégation

- Ces décisions fixent les **valeurs de départ**. Les montants et taux sont saisis comme **versions administrables** (jamais en dur) et peuvent être changés par une nouvelle version après les 90 jours du pilote.
- Une décision qui **engage Mme Asma/Matricia** (partage des commissions) ou **un tiers** (juriste, fiscaliste, banque) reste **conditionnelle** tant que cette personne n'a pas validé par écrit. La délégation du fondateur ne vaut pas validation à sa place.
- Les décisions qui s'écartent du Gold Master V4 FINAL ou d'`AGENTS.md` sont **retenues pour le pilote** ; le Gold Master est à mettre à jour une fois la validation obtenue, comme l'exige `AGENTS.md`. Aucun de ces deux documents n'a été modifié ici.
- Toute action en production reste réservée à l'utilisateur.

---

## 1. Positionnement

| Sujet | Décision | Pourquoi |
|---|---|---|
| Promesse | « Trouvez un prestataire vérifié, comparez des devis, suivez la mission et payez en règle. » | Une seule phrase, sans « 10 bibliothèques » ni « 200 services ». |
| Vocabulaire | « Prestataire » partout (plus de Professionnel / Sous-traitant / Fournisseur selon l'écran). | Constat U2 de l'audit. |
| Portes d'entrée | Deux : « Trouver un prestataire », « Proposer mes services ». La franchise est une page secondaire. | Chaque côté du marché comprend où cliquer. |
| Domaines au lancement | `ACC`, `COM`, `IT` (décision du 2026-12-12). Les 7 autres sont masquées. | Contenu et intervenants prêts ; les trois se vendent au même client. |
| Ville | Casablanca, puis Rabat. | Casablanca-Settat concentre environ 38 % des entreprises. |
| Client visé | PME de 10 à 200 salariés sans direction des achats. | Elles ont un budget ; les TPE sont nombreuses mais fragiles. |
| Prestataire visé | Auto-entrepreneurs qualifiés et petites sociétés ; experts-comptables pour `ACC`. | Offre abondante, besoin de clients et de dossiers conformes. |
| Langues et monnaie | FR et AR (RTL), dirham marocain uniquement. | Une seule devise simplifie RIB, TVA et rapprochement. |

## 2. Abonnement client (D-02, D-03)

**Décision : fin du mur payant à J+30. Le client retombe sur un niveau gratuit permanent au lieu d'être bloqué.**

- À l'activation : 30 jours des fonctions du plan Premium, sans carte (essai du Gold Master conservé).
- Après l'essai : niveau **Découverte** gratuit, permanent. Le client garde données, contrats, missions et obligations, et peut continuer à lancer des consultations dans les limites du plan Découverte.
- Les noms Premium, Gold et Platinum du Gold Master sont conservés.

| Plan | Prix HT (MAD) | Mensuel / annuel | Public | Contenu |
|---|---|---|---|---|
| Découverte | 0 | — | Tout client | Diagnostic complet, consultations limitées, contrat, suivi de mission, coffre-fort. Limites fixées dans la version du plan. |
| Premium | 490 | 490 / mois ou 4 900 / an | PME | Consultations illimitées, comparateur complet, jalons et réception, 1 site, 3 utilisateurs. |
| Gold | 1 290 | 1 290 / mois ou 12 900 / an | PME structurées | Approbations, budget annuel, centres de coûts, jusqu'à 3 sites et 10 utilisateurs, prestations récurrentes. |
| Platinum | à partir de 3 500, sur devis | Annuel | Groupes, donneurs d'ordre | Multi-sites illimité, interlocuteur dédié, exports comptables et UBL. |

- Les prix sont **HT** ; le TTC est calculé par le moteur fiscal, jamais en dur.
- Paiement annuel par virement, mensuel par carte CMI.
- **Offre fondateurs** : les 50 premiers clients annuels bénéficient de −30 % pendant 12 mois. Elle se saisit comme règle versionnée avec date de fin.
- **Crédits, wallet, Boxes, récompenses : non vendus au lancement.** Le code et le ledger restent en place ; l'offre publique s'appuie sur les fonctions, pas sur des crédits. Les plans diffèrent par fonctionnalités et nombre de sites et d'utilisateurs.

Pourquoi ces niveaux : au-dessus des logiciels de facturation locaux (149 à 549 DH par mois), nettement sous les 3 000 DH par mois annoncés par une plateforme de mise en relation du BTP, et loin d'une journée de consultant (1 400 à 4 500 DH). La conversion se mesure à J+90 ; si elle est sous 8 %, Premium descend.

## 3. Commission des prestataires (D-01) — conditionnelle à Mme Asma

**Décision : barème dégressif unique pour `ACC`, `COM` et `IT`, au lieu des 20 % fixes de la règle V2.**

| Situation | Taux sur le prix HT du prestataire |
|---|---|
| Première mission avec un client | **12 %** |
| À partir de la 3ᵉ mission avec le même client, ou après 6 mois de relation | **8 %** |
| Client invité par le prestataire (cas F de la règle V2) | **5 %** |
| Minimum par mission | **150 DH** |

- Le prestataire fixe librement son prix (Gold Master §4.18) ; la commission ne s'ajoute pas au prix payé par le client.
- La commission n'est facturée qu'**après encaissement confirmé** de la mission.
- Les pénalités de non-conformité suivent le contrat (Gold Master §4.31), inchangées.
- Délai de paiement de la facture de commission : **7 jours**, relances J+4, J+6, J+7, restriction des nouvelles opportunités à J+8, comme prévu.
- **Pas de programme d'apporteurs séparé.** Un expert-comptable s'inscrit comme prestataire `ACC`, invite ses clients et bénéficie du taux de 5 %.
- **Pas de visibilité payante.** Elle casserait la rotation équitable (`MAT-FUNC-019`) et la confiance.

Pourquoi : la règle V2 à 20 % dépasse les références du marché (Malt : 10 % puis 5 %, et 2 % sur client apporté) et la marge de nombreux prestataires ; elle pousse au contournement. Le revenu vient du volume de missions (exemple chiffré dans l'analyse stratégique §5).

**Reste à obtenir** : la validation écrite de Mme Asma sur ce barème **et** sur le partage entre associés. La structure de partage proposée par la règle V2 (cas A à F, prime d'apport) est conservée telle quelle pour le pilote, appliquée à la commission nette ; elle ne devient définitive qu'avec sa signature.

## 4. Encaissement (D-05)

| Flux | Décision |
|---|---|
| Abonnement mensuel | Carte via CMI. |
| Abonnement annuel | Virement bancaire, la référence étant le numéro de facture. |
| Commission | Virement sous 7 jours à réception de la facture mensuelle ; déclaration « J'ai payé » avec justificatif, rapprochement par Matricia. |
| Paiement de la mission | Du client au prestataire, directement. Matricia n'encaisse pas ces fonds. |
| PayPal | Désactivé au lancement (aucune preuve de son usage chez les PME marocaines). Le code reste. |
| Devise | MAD uniquement. |
| Paiement via établissement agréé | **Étape après le pilote**, avec un partenaire agréé par Bank Al-Maghrib, après avis d'un juriste (loi 103-12). Matricia ne détient pas de fonds avant. |

## 5. Franchise

| Sujet | Décision |
|---|---|
| Franchise IT (D-08) | Mandat à créer pour Hatim Ahmitech, périmètre `IT`, droit d'entrée nul, partage 50 % Hatim / 50 % Jalil-NEOXA, 0 % Mme Asma. Date d'effet = date de signature, avant le premier relevé IT. |
| Franchises `ACC` et `COM` | Règle `AGENTS.md` conservée : droit d'entrée comptant ou retenue sur six mois maximum. Le **montant** reste une donnée à fournir (négocié par bibliothèque). |
| Nouvelles franchises | **Aucune vendue avant le jour 90** et la lecture des chiffres du pilote. |
| Solde du droit d'entrée (D-07) | Formule retenue : principal − (paiements confirmés + retenues appliquées) + annulations ou remboursements. Relecture par un expert-comptable avant publication. |
| Délais affichés aux franchisés | Réponse à une demande : 2 jours ouvrés. Relance : 5 jours ouvrés. Contestation d'un relevé : 15 jours. Valeurs de départ, versionnées. |
| Attribution « amené par » (D-09) | Preuve = invitation acceptée, tracée et figée à l'acceptation ; durée 24 mois ; en cas de double invitation, la première acceptée l'emporte ; contestation par l'admin sous 15 jours, décision historisée. |

## 6. Gouvernance et sécurité

| Sujet | Décision |
|---|---|
| Mode administrateur unique (D-10) | **Conservé pour le pilote, mais borné** : durée de 30 jours, renouvelable seulement par décision journalisée et notifiée aux deux associés. Désactivation obligatoire à l'arrivée d'un second gouverneur ou au jour 90. Cela suit la décision antérieure de ne pas toucher au mode tel quel (D1 de l'audit), tout en fermant le renouvellement sans fin (constat N4). |
| Données démo en production (D-11) | Masquées par défaut (déjà fait pour l'admin). **Purge avant l'ouverture publique**, exécutée par l'utilisateur après sauvegarde. Aucune purge ne se fait sans sa confirmation. |
| Accès démo en production | La session Administrateur sans mot de passe est **fermée en production** : aucune variable d'environnement ne peut l'ouvrir (code et tests, constat S1). Les autres profils démo restent soumis aux deux variables `MATRICIA_DEMO_ACCESS_ENABLED` et `MATRICIA_DEMO_PRODUCTION_ACCESS_ENABLED`, qui doivent rester vides en production. Pour une démonstration Administrateur, utiliser un environnement de préproduction (`APP_ENV=staging`). |
| Prestataires de paiement et d'e-mail | CMI et Resend sont les voies de lancement ; les preuves en sandbox sont exigées avant la production. |

## 7. Juridique et conformité

| Sujet | Décision |
|---|---|
| Signature électronique (D-13) | Pilote : signature avancée via Yousign pour contrats de mission et contrat partenaire, avec une clause de convention de preuve dans les CGU. Pour un acte qui exige une signature **qualifiée**, utiliser un prestataire agréé DGSSI (loi 43-20). Le juriste confirme les types d'actes concernés avant la production. |
| Contrat partenaire (D-14) | Un juriste marocain rédige le modèle versionné. Sans lui, la plateforme n'affiche rien comme « signé électroniquement ». |
| Retenue à la source sur la commission (D-06) | Ne pas l'appliquer au lancement. Avis écrit d'un fiscaliste dans les 30 jours ; si elle s'applique, nouvelle version de règle fiscale. |
| Facture électronique | Les factures Matricia suivent le format UBL dès que le décret d'application est publié. Surveillance du décret : tâche explicite du plan (5.1). |
| Retenue à la source des auto-entrepreneurs, délais de paiement | Fonctions de suivi livrées en phase 5 comme arguments de vente. |
| Données personnelles (CNDP) | Déclarations à déposer avant l'ouverture publique ; autorisation de transfert si l'hébergement est hors du Maroc. |
| WhatsApp | Lancement : lien de contact WhatsApp pour le support. Notifications WhatsApp Business en phase 5, après validation du compte. |

## 8. Offres d'entrée par domaine

- `ACC` : « Prêt pour la facture électronique 2026 », dossier de prime TPME, suivi des délais de paiement.
- `COM` : identité visuelle, site web, présence réseaux sociaux.
- `IT` : audit de cybersécurité de base, infogérance, passage au cloud.
- Offre croisée : une mission `ACC` déclenche la proposition du diagnostic `COM` et `IT` (même passeport).
- Vérification du dossier prestataire : **gratuite pendant le pilote** pour recruter l'offre ; payante (300 à 500 DH, une fois) au-delà de 100 prestataires.

## 9. Critères de réussite au jour 90

Ce sont des **cibles fixées par hypothèse**, pas des mesures. Elles servent à décider l'ouverture d'autres domaines et de franchises.

| Indicateur | Cible |
|---|---|
| Missions signées | au moins 40 |
| Consultations qui reçoivent au moins 3 devis | au moins 60 % |
| Commission encaissée / commission facturée | au moins 90 % |
| Clients qui commandent une deuxième mission | au moins 25 % |
| Conversion Découverte → plan payant | au moins 8 % |
| Délai demande → premier devis | au plus 48 heures |
| Part des paiements hors plateforme détectés | à mesurer ; décision sur le paiement via partenaire agréé |

Si deux cibles ou plus ne sont pas atteintes : pas d'ouverture de domaines ni de franchises ; ajustement des prix, des taux ou de l'offre, puis nouvelle période de 60 jours.

---

## Ce que je ne peux pas décider à votre place

À fournir ou à faire par vous :
1. **Identité légale réelle** (raison sociale, forme, capital, RC, ICE, IF, adresse, directeur de publication) — D-04.
2. **RIB de Matricia** en MAD — D-05.
3. **Validation écrite de Mme Asma** du barème de commission et du partage — D-01.
4. **Montants des droits d'entrée** `ACC` et `COM`.
5. **Avis d'un juriste** (contrat partenaire, signature, paiement via partenaire agréé) et **d'un fiscaliste** (retenue sur commission).
6. **Comptes externes** : CMI, Resend, prestataire de signature, WhatsApp Business, éventuel accès à la plateforme DGI.
7. **Toute action en production** : migrations, purge de données démo, variables d'environnement, création du mandat de Hatim.

## Ce que ces décisions changent dans le code

À planifier dans `docs/plans/PLAN_CORRECTION_GLOBALE_2026-12-12.md` :
- niveau gratuit Découverte et retombée après essai (phase 6, 6.3) ;
- barème de commission dégressif par nombre de missions avec le même client, avec minimum (phase 2, 2.4) ;
- bibliothèques actives limitées à trois et fonctions gelées masquées (phase 6, 6.1 et 6.2) ;
- mode administrateur unique borné (phase 1, 1.7) ;
- PayPal désactivé au lancement (configuration, phase 2, 2.9).
