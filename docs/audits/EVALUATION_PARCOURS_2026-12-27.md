# Évaluation de toutes les actions de Matricia et propositions de simplification (2026-12-27)

## Méthode et limites

- **Sources** :
  - le code de la branche `claude/franchise-lot6-1797974711`, qui contient les lots 1 à 6 (PR #62 à #68, pas encore fusionnées) ;
  - les pages publiques de `matricia-domain.vercel.app`, consultées en lecture seule.
- **Volume** : 230 pages, dont 18 publiques, 40 client, 39 sous-traitant, 38 franchise et 78 administration, plus 17 pages partagées (connexion, entreprise, messagerie…).
- **Limites** :
  - aucun parcours connecté n'a été déroulé dans un navigateur : la base locale est arrêtée, et je n'ai soumis aucun formulaire en production ;
  - les constats sur les espaces connectés viennent du code (champs, boutons, messages, règles serveur) ;
  - les notes (sur 5) mesurent la facilité pour un utilisateur, pas la qualité technique, qui est bonne : contrôles serveur, isolation des données, historique des versions, tests.
- **Rapports antérieurs** : ceux du 4 décembre (`CLIENT_`, `PROVIDER_` et `ADMIN_SPACE_CONTENT_ANALYSIS_2026-12-04.md`). Une partie a été corrigée depuis : menus client et sous-traitant réduits, onglets de section, espace franchisé (lots 1 à 6). Ce document ne reprend que ce qui reste vrai.

## 1. Synthèse

| Parcours | Note | Principal frein |
|---|---|---|
| Découverte publique (accueil, services, entreprises) | 3/5 | Une même intention sous 5 libellés et 3 pages d'aiguillage |
| Prédiagnostic public | 4/5 | Repris dans l'espace connecté comme bilan indicatif, mais son analyse attend un bouton peu clair (« Lancer le diagnostic ») |
| Décrire un besoin (public) | 4/5 | L'étape 4, « Compléments et documents », ne permet de rien déposer |
| Inscription | 2,5/5 | Le champ courriel n'apparaît qu'après la case des conditions ; le profil est demandé deux fois |
| Connexion | 3/5 | Raccourcis de démonstration visibles sur l'adresse de production |
| Création de l'entreprise | 2,5/5 | ICE obligatoire dès le premier écran ; page différente selon le profil |
| Conformité client | 2/5 | Environ 25 champs, vocabulaire de versions, « Rechargez la page pour vérifier » |
| Bilan connecté | 3/5 | Second moteur de diagnostic, calcul lancé à la main (« Calculer la santé globale ») |
| Recevoir et comparer les devis | 4/5 | Comparaison claire ; le classement porte sur le prix seul |
| Contrat, mission, jalons, paiement | 3/5 | Étapes réparties entre Demandes, Projets, Contrats et Finances, sans fil conducteur |
| Inscription et qualification sous-traitant | 3,5/5 | Liste claire en 6 étapes, mais longue et sans ordre imposé |
| Répondre à une consultation (devis) | 2,5/5 | Une vingtaine de champs, enregistrement et envoi séparés, « reconfirmation d'identité » |
| Facturation sous-traitant | 2,5/5 | 5 écrans pour une seule question : « qu'est-ce qu'on me doit, qu'est-ce que je dois ? » |
| Espace franchisé | 4/5 | Corrigé par les lots 1 à 6 ; à vérifier visuellement après fusion |
| Administration | 3,5/5 | 78 pages ; la file « Aujourd'hui » existe, mais Pilotage mélange croissance et sécurité |

**Constat d'ensemble** : les règles métier sont solides et bien protégées. Le parcours pèche surtout par sa forme :
- trop de portes d'entrée ;
- des informations demandées trop tôt ou deux fois ;
- une opération (demande → devis → contrat → mission → paiement) répartie sur plusieurs rubriques au lieu d'un seul dossier suivi de bout en bout.

## 2. Évaluation action par action

### 2.1 Découverte publique

| Action | Constat | Évaluation |
|---|---|---|
| Accueil | 3 boutons : « Analyser mon entreprise », « Décrire un besoin précis », « Proposer mes services ». Clair. | ✅ |
| `/services` | Reprend les 3 choix avec d'autres mots (« Je veux comprendre une difficulté », « J'ai un besoin précis », « Je cherche à proposer mon expertise »). S'y ajoutent 4 domaines, une liste de services avec « Choisir ce service », et un bouton « Trouver le bon parcours ». | ⚠️ Deuxième aiguillage ; la liste de services ressemble au catalogue que la refonte devait cacher |
| `/entreprises` | 4 choix : « Lancer le diagnostic », « Décrire mon besoin », « Voir les offres », « Me connecter ». | ⚠️ Troisième aiguillage, avec encore d'autres libellés |
| `/abonnements` | 3 formules affichées « Sur demande », sans prix. | ⚠️ Comparaison impossible ; pousse vers le contact |
| `/contact` | Formulaire complet avec consentement. | ✅ |
| `/franchise` | Présentation du modèle, puis « Déposer ma candidature ». | ✅ |

**Libellés de la même intention** (« je ne sais pas par où commencer ») : « Analyser mon entreprise », « Lancer le diagnostic », « Je veux comprendre une difficulté », « Trouver le bon parcours », « Commencer mon parcours ».

### 2.2 Prédiagnostic et besoin (publics)

- **Prédiagnostic** :
  - un choix parmi 7 domaines, ou « Je ne sais pas, faites un bilan général » ;
  - puis quelques questions ;
  - puis un résultat en 3 points : votre réponse, votre priorité, une action recommandée. ✅ C'est le meilleur parcours de l'application.
- **Décrire un besoin** se fait en 5 étapes : Décrire, Services proposés, Questions, Compléments et documents, Récapitulatif.
  - ✅ Seules les questions manquantes sont posées, et les valeurs déjà connues sont proposées.
  - ⚠️ L'étape 4 annonce elle-même que « Les pièces se déposent dans Documents après enregistrement de la demande ». C'est une étape sans action.
  - ⚠️ Un brouillon est gardé, mais le besoin n'est enregistré qu'après connexion, création de l'entreprise et retour sur le récapitulatif.

### 2.3 Inscription et connexion

| Action | Constat | Évaluation |
|---|---|---|
| Choisir son profil | 3 cartes (Entreprise, Professionnel, Candidat franchisé). Chaque carte recharge la page. | ⚠️ |
| Saisir son courriel | Le champ est caché tant que la case « J'accepte les Conditions… » n'est pas cochée. Avant, on ne voit que « Acceptez les conditions pour continuer ». | ❌ Le premier écran semble sans formulaire ; c'est l'abandon le plus probable |
| Langue | « Langue de communication préférée : Français » est un simple texte, sans choix. | ⚠️ Ressemble à un réglage, mais n'en est pas un |
| Code par courriel | Code à 6 chiffres, renvoi possible, message neutre si l'adresse est inconnue. | ✅ |
| Connexion | Code par courriel ou mot de passe. ✅ Mais la page publique affiche aussi « Connexion automatique », des boutons « Client / Sous-traitant / Franchisé » et des « Raccourcis par région ». | ❌ La démonstration est visible sur l'adresse de production (décision déjà signalée) |

### 2.4 Création de l'entreprise

- **Champs obligatoires** dès le premier écran : raison sociale, nom affiché et **ICE**. Un entrepreneur qui veut seulement décrire un besoin doit chercher son ICE avant de voir quoi que ce soit.
- **Profil** :
  - pour un sous-traitant ou un franchisé, le formulaire propose **de nouveau le choix du rôle**, déjà fait à l'inscription ;
  - pour un client, le rôle est figé.
- **Mise en page** :
  - client : la page s'affiche dans l'espace connecté ;
  - sous-traitant et franchisé : page isolée, sans menu.

  Deux expériences pour la même action.
- ✅ Un lien « Rejoindre une entreprise existante » évite les doublons.

### 2.5 Conformité de l'entreprise (client)

- **Formulaire** : 4 blocs d'environ 25 champs :
  - identité et activité ;
  - adresse et contact ;
  - représentant autorisé ;
  - déclarations.
- **Justificatifs** : chaque pièce demande un type, un numéro, un émetteur, deux dates et un fichier.
- **Questions de conformité**, puis « Soumettre à Matricia ».
- ❌ Après l'enregistrement, le message dit : « Version {n} enregistrée. Rechargez la page pour vérifier puis soumettre le dossier. » L'utilisateur doit recharger lui-même la page.
- ❌ Le vocabulaire est interne : « Profil société versionné », « Enregistrer une nouvelle version », « Chaque réponse crée une version immuable ».
- ⚠️ On ne sait pas **quand** la conformité devient obligatoire. La fonction serveur de création d'une demande depuis le besoin n'exige pas, à la lecture, un dossier validé. L'utilisateur remplit donc 25 champs sans savoir ce qu'ils débloquent.

### 2.6 Espace client connecté

- **Menu** : 9 entrées (Accueil, Bilan & priorités, Demandes & devis, Projets, Documents, Messages, Finances, Mon entreprise, Aide & litiges) et un menu « Plus » (Récompenses, Favoris).
  - Projets se décline en Missions, Contrats et Sites.
  - Finances se décline en Factures, Abonnement, Crédits & Box et Achats groupés.
  - ✅ C'est nettement mieux que les 18 entrées du 4 décembre.
- **Bilan connecté** :
  - c'est un deuxième diagnostic, distinct du prédiagnostic public : « Commencer le questionnaire », puis « Calculer la santé globale » ;
  - ✅ le résultat public y est repris comme bilan indicatif, mais ⚠️ son analyse attend un bouton « Lancer le diagnostic » ;
  - ⚠️ le calcul est un bouton au lieu d'être automatique ;
  - ⚠️ « Comparer Essentielle / Standard / Avancée » ajoute un troisième niveau de choix.
- **Comparer les devis** :
  - ✅ offres A/B/C côte à côte, avec un message clair quand une condition manque (« Non renseignées dans le devis — demander une clarification ») ;
  - ✅ les critères (prix, délai, périmètre, garantie, maintenance, paiement) sont listés comme repères, sans réglage à faire ; le classement affiché porte sur le prix seul, et le texte le dit.
  - *Correctif du 2026-12-27* : la première version de ce rapport parlait de 6 curseurs à régler ; c'était une erreur de lecture du code.
- **Après le choix**, chaque étape est dans une rubrique différente :

  | Étape | Rubrique |
  |---|---|
  | Contrat | Projets › Contrats |
  | Mission et jalons (« Accepter le jalon » / « Refuser le jalon ») | Projets › Missions |
  | Paiement | Finances |
  | Litige | Aide & litiges |

  ❌ La demande d'origine ne montre pas où l'on en est. Le client doit savoir qu'après « Choisir cette offre », il doit aller dans Projets, puis Contrats, puis Missions, puis Finances.
- **Paiement** : seuls les moyens configurés côté serveur sont proposés (PayPal, CMI, démo). ✅ Aucune option fictive.

### 2.7 Espace sous-traitant

- **Inscription publique** : description de l'activité, puis choix du domaine et des services (« + Mon service n'est pas répertorié »), puis inscription. ✅ La sélection est reprise dans la qualification.
- **Qualification** : liste de 6 étapes, chacune avec son bouton :
  - Compléter mon entreprise ;
  - Déclarer mes services et régions ;
  - Ajouter mes pièces ;
  - Remplir le questionnaire ;
  - Indiquer ma capacité ;
  - Signer le contrat partenaire.

  Les états sont explicites : « Dossier à compléter », « En cours d'examen », « Informations demandées », « Dossier qualifié ». ✅ C'est un bon modèle.

  ⚠️ L'ordre n'est pas guidé : on peut ouvrir le contrat partenaire avant d'avoir déclaré ses services.
- **Menu** : 6 entrées (Accueil, Opportunités, Missions, Facturation, Messages, Mon entreprise). ✅
- **« Mon entreprise » regroupe 9 onglets** : qualification, services, documents, réputation, marketing, inviter un client, entreprise, préférences, mode client. ❌ Tout ce qui n'avait pas de place est rangé là.
- **Répondre à une consultation** :
  - il faut d'abord accepter l'invitation ;
  - le devis compte une vingtaine de champs : solution, livrables, inclus, exclus, prérequis, garantie, maintenance, conditions de paiement, durée, date de début, validité, lignes (libellé, quantité, unité, prix), options, TVA ;
  - ❌ l'enregistrement et l'envoi sont deux formulaires distincts ;
  - ❌ après sélection, un bloc « Reconfirmation d'identité » s'affiche, et pour les gestionnaires un bloc de « republication d'identité héritée » : jargon technique ;
  - ⚠️ si la règle de TVA de la catégorie manque, le devis est bloqué. Le message est juste, mais c'est un problème de configuration qui retombe sur le sous-traitant.
- **Facturation** : 5 écrans (Facturation, Pré-relevé, Factures Matricia, Commissions, Échéancier). ❌ Pour le sous-traitant, il n'y a que deux questions : ce que l'on me doit, et ce que je dois à Matricia.
- **Messagerie** : `/sous-traitant/messages`, alors que le client utilise `/messagerie`. ⚠️ Deux adresses pour la même fonction.

### 2.8 Espace franchisé

Les points de l'audit du 21 décembre ont été traités par les lots 1 à 6 :
- libellés et titres ;
- objectifs ;
- règles guidées ;
- finance ;
- traduction arabe du catalogue ;
- accessibilité ;
- mobile.

Note : 4/5, à confirmer par une vérification visuelle après fusion (aucun aperçu Vercel de l'application n'existe).

### 2.9 Administration

- **Menu** : 7 entrées (Accueil, Acteurs, Parcours, Catalogue, Finance, Pilotage, Configuration), 78 pages au total.
  - Finance compte 9 sous-pages : Finance du jour, Offres Box, Abonnements, Packs crédits, Facturation clients, Facturation prestataires, Approbations, Incitations, Achats groupés.
  - Pilotage mélange marketing, analyses, contrôle des abus, confidentialité, sessions et opérations.
- ✅ L'accueil admin (centre de pilotage) a déjà une file « Aujourd'hui », triée par priorité et par retard, avec une action par dossier. *Correctif du 2026-12-27* : la première version de ce rapport affirmait le contraire.
- ⚠️ Pilotage mélange marketing, analyses, contrôle des abus, confidentialité, sessions et opérations.

## 3. Problèmes de structure et de logique, transverses

1. **Trop de portes d'entrée pour une même intention.** Il y a 3 aiguillages publics, 5 libellés et 2 diagnostics (public et connecté). L'utilisateur ne sait pas si « Bilan », « Diagnostic » et « Analyse » désignent la même chose.
2. **Informations demandées avant d'être utiles** : ICE à la création de l'entreprise, 25 champs de conformité avant toute demande, case à cocher avant même de voir le champ courriel.
3. **Informations demandées deux fois** : le profil (inscription, puis création de l'entreprise) et le diagnostic (public, puis connecté).
4. **Une opération éclatée** : demande, devis, contrat, mission, jalons, paiement et litige sont dans 5 rubriques. Aucun écran ne répond à « où en est mon projet et que dois-je faire ? ».
5. **Vocabulaire technique visible** : version, immuable, republication, reconfirmation d'identité, santé globale.
6. **Actions en deux temps sans raison visible** : enregistrer puis envoyer un devis, enregistrer puis recharger puis soumettre la conformité.
7. **Doublons d'adresses** : deux messageries, et `/actions` à côté du bloc « À traiter » de l'accueil.
8. **Règles de blocage annoncées trop tard** : TVA manquante découverte au moment du devis, conformité dont on ignore à quoi elle sert, contrat partenaire ouvrable avant les services.

## 4. Propositions

### 4.1 Principes à appliquer partout

- **Une action principale par écran**, avec un libellé verbe + objet (« Envoyer le devis »).
- **Ne jamais redemander une information connue.** Elle est préremplie et confirmée d'un clic.
- **Demander au dernier moment utile.** Le pourquoi est affiché (« nécessaire pour signer le contrat »).
- **Un seul dossier par opération**, avec une frise d'étapes et « prochaine action : … par … ».
- **Un statut a toujours un responsable et une suite.** Pas d'état sans bouton ni explication.
- **Le vocabulaire est celui du client** : bilan, besoin, devis, contrat, mission, paiement. Les termes techniques (version, identité, hash) restent dans l'historique.
- **L'enregistrement est automatique**, et un seul bouton d'envoi termine l'étape.

### 4.2 Parcours cibles

**A. Entrée publique : un seul aiguillage**
- L'accueil garde ses 3 boutons, qui deviennent l'unique vocabulaire :
  - « Faire le point sur mon entreprise » (prédiagnostic) ;
  - « Décrire un besoin précis » ;
  - « Proposer mes services ».
- `/services` et `/entreprises` reprennent exactement ces 3 boutons. La liste de services passe sous « Exemples de besoins », sans « Choisir ce service ».
- `/abonnements` affiche au moins un prix « à partir de », ou le retire du menu tant qu'il n'existe pas.

**B. Inscription en un écran**
1. Profil choisi par 3 boutons radio, sans rechargement.
2. Champ courriel visible tout de suite, avec la case des conditions juste au-dessus du bouton « Recevoir mon code ».
3. Langue proposée en vrai choix (FR / AR).
4. Saisie du code.

Le rôle choisi est transmis à la création de l'entreprise et n'est plus redemandé.

**C. Entreprise en deux temps**
- À la création : nom de l'entreprise seul, et ville en option. Le reste est facultatif.
- ICE, IF et RC deviennent obligatoires **au moment de signer le premier contrat ou de payer**. Un message l'annonce dès la création : « Vous pourrez ajouter ces informations plus tard ; elles seront demandées avant la signature d'un contrat ».
- Même mise en page pour les trois profils.

**D. Conformité en liste d'étapes, comme le sous-traitant**
- Reprendre le modèle de la qualification sous-traitant :
  - « Où en est votre dossier » ;
  - 4 étapes (Entreprise, Représentant, Justificatifs, Déclarations), chacune avec son état ;
  - l'enregistrement automatique remplace « Rechargez la page » ;
  - le bouton « Envoyer pour vérification » n'apparaît qu'une fois tout rempli.
- Pour un justificatif, demander seulement le type et le fichier. Le numéro et les dates sont lus ou saisis par l'équipe de vérification.

**E. Un seul bilan**
- Le résultat du prédiagnostic public devient automatiquement le premier bilan dans l'espace connecté.
- Le bilan connecté approfondit ce point de départ ; le calcul se lance seul à la fin du questionnaire.
- « Bilan & priorités » reste une entrée, mais chaque priorité porte un bouton « Décrire ce besoin », prérempli.

**F. Besoin en 4 étapes**
- Supprimer l'étape « Compléments et documents ».
- Proposer « Ajouter un document » dans le récapitulatif, déposé après l'enregistrement, comme aujourd'hui.

**G. Le dossier de projet, colonne vertébrale du client**
- La page d'une demande devient le dossier du projet, avec une frise :

  > Besoin envoyé → Devis reçus (n) → Offre choisie → Contrat signé → Mission en cours (jalons) → Paiements → Clôture

- Chaque étape ouvre le bon écran dans le même dossier. La rubrique « Projets » liste ces dossiers.
- Menu client proposé (7 entrées) : Accueil, Bilan, Mes projets (demandes, devis, contrats, missions), Documents, Messages, Finances, Mon entreprise. « Aide & litiges » passe dans le menu du compte et dans chaque projet (« Signaler un problème »).

**H. Comparer les devis**
- Rien à changer dans la structure : l'écran est déjà clair (voir 2.6). On peut ajouter plus tard un tri « le plus rapide » à côté du tri par prix.

**I. Devis sous-traitant en 3 étapes**
1. **Solution** : description et livrables.
2. **Prix** : lignes, options et TVA déduite de la catégorie.
3. **Conditions** : durée, début, validité. Paiement, garantie et maintenance sont préremplis depuis le profil du sous-traitant et modifiables.

- Enregistrement automatique et un seul bouton « Envoyer le devis » à la fin.
- Accepter l'invitation se fait implicitement en commençant le devis, avec un bouton « Décliner » séparé.
- La reconfirmation d'identité et la republication deviennent une simple confirmation « Vos coordonnées sont-elles toujours exactes ? », affichée seulement si elles ont changé.
- Une règle de TVA manquante est signalée à l'administration avant l'envoi de la consultation, pas au sous-traitant.

**J. Ranger « Mon entreprise » côté sous-traitant**
- **Mon profil** : qualification, services et régions, documents, réputation.
- **Développer mon activité** : marketing, inviter un client.
- **Paramètres** (menu du compte) : entreprise, préférences, mode client.
- La liste de qualification impose l'ordre : le contrat partenaire n'est proposé qu'après les services et les pièces.

**K. Facturation sous-traitant en 2 onglets**
- **Mes encaissements** : factures émises, paiements attendus, échéancier.
- **Ma relation Matricia** : pré-relevé, factures Matricia, commissions, sur une seule page avec un total « à régler / à recevoir ».

**L. Une seule messagerie, un seul « À traiter »**
- Une adresse `/messagerie` pour tous les espaces ; l'espace actif filtre les fils.
- « À traiter » reste le bloc de l'accueil. `/actions` y redirige.

**M. Administration**
- La file « Aujourd'hui » existe déjà en tête du centre de pilotage ; la garder comme point d'entrée unique.
- Pilotage est scindé en « Croissance » (marketing, analyses) et « Sécurité » (abus, confidentialité, sessions, opérations).

**N. Démonstration**
- Masquer « Connexion automatique » et les raccourcis de démo sur l'adresse de production, ou les servir depuis un environnement distinct. Décision déjà signalée, toujours ouverte.

## 5. Ordre de réalisation proposé

| Lot | Contenu | Effet attendu |
|---|---|---|
| **7 — Entrée et inscription** (petit) | B (courriel visible, rôle sans rechargement, langue), rôle non redemandé, A (un seul vocabulaire public), F (besoin en 4 étapes), N (si décidé) | Moins d'abandons au premier écran |
| **8 — Entreprise et conformité** (moyen) | C (ICE au moment du contrat ; demande l'accord de Mme Asma et Jalil-NEOXA, car c'est une règle métier), D (liste d'étapes, enregistrement automatique) | Premier besoin envoyé sans formalités |
| **9 — Dossier de projet** (gros) | G (frise et menu client à 7 entrées), H (profils de comparaison), L (une messagerie) | Le client sait toujours où il en est |
| **10 — Sous-traitant** (moyen) | I (devis en 3 étapes), J, K | Devis plus rapide, facturation lisible |
| **11 — Bilan et administration** (moyen) | E (un seul bilan), M (file de décisions) | Moins de doublons, décisions plus rapides |

Chaque lot suit les règles du dépôt : FR et AR, 360 px, accessibilité, tests, pas de logique métier dans l'interface. Les changements de règles métier (C : moment où la conformité devient obligatoire) passent par une décision écrite avant le code.
