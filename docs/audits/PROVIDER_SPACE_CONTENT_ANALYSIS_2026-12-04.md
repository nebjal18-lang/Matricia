# Espace sous-traitant (prestataire) — analyse du contenu, page par page (2026-12-04)

Source : captures et texte réellement rendu par l'audit local `9da048e9-427f-4551-b321-2d2c64b1fd63` (FR, 1280 px, organisation de recette « P05 E2E rôles P24-P26 »), 27 pages statiques. L'accueil prestataire (`/tableau-de-bord?workspace=provider`) n'est pas couvert par la matrice visuelle : il est analysé à partir de son contenu (`modules/provider/data/home/copy.ts`) et doit être ajouté à l'audit.

Critères : **objectif**, **contenu** (utile, exact, compréhensible par un professionnel non technique), **structure** (hiérarchie, une action principale), **cohérence** (données, vocabulaire, design).
Barème : ✅ conforme · ⚠️ à reprendre · ❌ bloquant pour une version professionnelle.

**Verdict global** : 5 pages correctes (Consultations, Devis, Planning, Documents, Préférences), 9 à reprendre, 13 bloquantes. L'espace est plus riche que l'espace client mais plus lourd : double navigation, répétitions sur chaque page, vocabulaire défensif et sous-pages de facturation presque vides.

---

## 1. Constats transverses

### 1.1 Bloc « Organisation prestataire » répété en tête de chaque page ❌
Chaque page commence par un formulaire « Organisation prestataire » (liste déroulante + bouton « Afficher ») qui affiche le nom brut « P05 E2E rôles P24-P26 9da048e9427f4551b3212d2c64b1fd63 ». Il occupe ~100 px avant le titre, sur les 27 pages. Le changement d'organisation doit vivre dans la barre supérieure (comme côté client), avec un nom commercial lisible, et le bouton « Afficher » doit disparaître (changement immédiat).

### 1.2 Badge publicitaire répété ❌
« Un profil complet vous rend plus visible auprès des dossiers compatibles » apparaît en encart en haut à droite de 10 pages (Consultations, Qualification, Services, Documents, Facturation, Mon entreprise, Réputation, Marketing…) et dans les bandeaux photo (Devis, Missions). Le même conseil répété partout perd tout effet. Il doit apparaître une seule fois, sur l'accueil, avec le pourcentage de complétude du profil et un lien direct.

### 1.3 Double navigation ❌
- Menu principal : 20 entrées (Accueil, Questionnaires de qualification, Qualification, Services & capacité, Consultations, Mes devis, Contrats, Missions & livrables, Planning, Documents, Facturation, Litiges, Mes achats, Réputation, Marketing, Messages, Mode Client, Mon entreprise, Préférences, Notifications).
- Sous-menu « MON ESPACE PROFESSIONNEL » sur Qualification, Services, Mon entreprise, Préférences : Mon profil, Mes services, Certifications, Disponibilités, Préférences, Notifications, Mon entreprise — qui duplique 6 entrées du menu principal.
- Mon entreprise ajoute encore 7 onglets (Profil, Équipe, Rôles, Invitations, Sécurité, Sessions, Préférences) et un fil d'Ariane.
Un prestataire a trois niveaux de navigation pour les mêmes écrans.

### 1.4 Vocabulaire défensif et technique ❌
Phrases écrites pour un auditeur ou un développeur, pas pour un professionnel :

| Page | Texte affiché |
|---|---|
| Échéancier | « Aucune date n'est inventée. » ; « L'approbation finance lève le gel J+8. » |
| Mes achats | « Aucun montant n'est inventé. » |
| Contrat partenaire | « Aucun document n'est inventé ici. » ; « La signature est enregistrée par une décision administrative. » |
| Factures Matricia | « Les montants viennent uniquement du serveur. » |
| Pré-relevé | « Événements exigibles constatés sur le ledger, avant émission du relevé. » |
| Commissions | « Reçus de commission immuables » |
| Facturation | « Ils sont validés côté serveur lors de la transmission. » |
| Messagerie | « isolée par prestataire » |
| Mode Client | « Même passeport organisation », « lors du bascule » (faute : « de la bascule ») |
| Identité | « responsables Provider » (anglais), « Ce parcours n'active aucun rôle ni essai Client » |
| Identité | « soumettez la version exacte à une revue indépendante » ; « Profil juridique versionné » |
| Marketing | « Enregistrer le brouillon versionné », « Demander la revue centrale », « Domaine autorisé », « Motif de modification » |
| Contrats | « Fixture E2E P25 », « Référence et empreinte de la version » |
| Questionnaires | « l'équipe référentiel Matricia doit publier le questionnaire » |
| Accueil (code) | « Une donnée indisponible n'est jamais remplacée par zéro. » ; « sans données confidentielles non autorisées » |

Règle cible : dire ce que le prestataire peut faire et ce qui va se passer ; les garanties d'intégrité restent dans le système, pas dans le texte.

### 1.5 États contradictoires ❌
- **Qualification** : badge « En cours d'examen » alors que toute la checklist est « À compléter » et que le questionnaire est « En attente de publication ». Un dossier incomplet ne peut pas être « en cours d'examen ».
- **Contrat partenaire** : « Non signé » et « Le contrat doit être valide avant de recevoir de nouvelles consultations », alors que Missions et Contrats affichent 2 missions et 2 contrats actifs.
- **Services** : « Aucun service n'est encore déclaré » alors que des missions sont en cours.
Même si les données de recette sont artificielles, l'interface doit calculer un état unique et cohérent (et l'accueil doit l'expliquer).

### 1.6 Texte « Page 1 » orphelin ⚠️
« Page 1 » apparaît seul sous l'en-tête de Missions, Facturation, Pré-relevé, Échéancier, Commissions, Factures Matricia : la pagination fuit hors des listes.

### 1.7 Trois modèles d'en-tête ⚠️
Bandeau photo (Devis, Missions, Identité juridique), en-tête standard avec encart publicitaire (majorité), en-tête avec pastille d'état (« Sous-traitant », « Non signé », « Échéances réelles », « Espace prestataire »). Les pastilles d'en-tête n'ont pas de sens commun.

### 1.8 Actions et couleurs ⚠️
- Bouton principal bleu en général, rouge pour « Demander le Mode Client », « Créer un devis » secondaire rose, « Poser une question » rose, bouton rose désactivé « Demander un échéancier ».
- Liens d'action en texte souligné encadré (« Préparer mes signatures »).
- Actions principales proposées sans objet : « Créer une facture » alors qu'aucune mission n'est facturable ; « Créer un devis » alors qu'aucune consultation n'est acceptée.

### 1.9 Slogans ⚠️
« Des retours authentiques au service d'un Maroc plus durable » (Réputation), filigrane « DES PARTENARIATS POUR DEMAIN » en bas de chaque page.

---

## 2. Analyse page par page

### 2.1 Accueil (`/tableau-de-bord?workspace=provider`) — ⚠️ (non audité visuellement)
- ✅ Bonne intention : « Que devez-vous traiter maintenant ? », synthèse (consultations, devis, missions, livrables, factures), actions prioritaires, trois stades (nouveau / qualifié / restreint).
- ⚠️ Textes d'aide techniques (« Une donnée indisponible n'est jamais remplacée par zéro », « sans données confidentielles non autorisées », « Équipe prestataire habilitée »).
- ⚠️ « Nouveau Prestataire — progression claire » : majuscule fautive, et la progression doit être visible (étapes + pourcentage), pas seulement décrite.
- ❌ Page absente de la matrice visuelle : ajouter `tableau-de-bord?workspace=provider` à l'inventaire de l'audit prestataire.

### 2.2 Consultations — ✅ avec réserves
- ✅ Liste filtrable, encart « Avant de répondre », étapes « Ce que vous pouvez préparer », « Questions liées au dossier ».
- ⚠️ « Voir mes critères » en action principale alors que la page n'a pas de consultation ; l'action utile est « Compléter ma qualification » tant que le dossier n'est pas qualifié.
- ⚠️ Colonne « Périmètre partagé » : terme interne.

### 2.3 Mes devis — ✅ avec réserves
- ✅ Parcours en 5 étapes, liste filtrable, « Avant de soumettre ».
- ⚠️ Deux boutons « Créer un devis » (bandeau + carte) alors qu'aucune consultation n'est acceptée : désactiver avec explication, ou conduire vers Consultations.
- ⚠️ « Fiscalité configurée » est une étape que le prestataire ne fait pas : la présenter comme information.

### 2.4 Créer un devis multiligne — ⚠️
- Page d'entrée vide : « Aucune consultation acceptée sur cette page » + « Ouvrez toutes les consultations pour rechercher et parcourir les autres pages ». Phrase confuse ; « multiligne » est un terme technique. Titre cible : « Nouveau devis ».

### 2.5 Contrats et avenants — ❌
- Titre de carte « Contrat · v1 » : ni client, ni objet, ni montant en tête.
- « Fixture E2E P25 » affiché comme motif ; « Référence et empreinte de la version » ; « Clauses convenues : Aucune disposition enregistrée » ; « Demande, clarifications et devis figés ».
- Message alarmant « activé sans preuve de signature vérifiée… ne peut plus être envoyé au circuit de signature » sans action.
- « Proposer un avenant et modifier le périmètre contractuel » : libellé trop long.
- Cible : carte métier (client, objet, montant, statut lisible, prochaine échéance, mission liée), détails techniques repliés.

### 2.6 Missions & livrables — ❌
- Colonne « Missions » affiche « Jalon P25 2 » (nom du jalon, pas de la mission) ; « Prochaine action » répète le même jalon ; colonnes « Accès : Voir » et « Action : Voir » en double.
- « Suivi de la mission » reprend mot pour mot le texte de « Préparer un livrable ».
- « Préparer un livrable » puis « Le dépôt de preuve se fait depuis le dossier de mission, pas depuis une zone de dépôt ici » : carte qui annonce une action qu'elle ne permet pas.
- « Vous êtes actuellement à l'étape « Mission » » : générique.
- « Avenants et changements » : bloc de règles juridiques (« Aucun changement ne doit être écrit hors d'un avenant ») en carte permanente.
- Cible : tableau (mission = objet + client, prochain jalon + échéance, livrables à remettre, statut), action « Remettre un livrable » par ligne ; règles d'avenant dans l'aide contextuelle.

### 2.7 Planning — ✅
- ✅ Semaine, navigation, légende des types d'événements, état vide clair.
- ⚠️ Légende de 6 couleurs visible même sans événement ; « Conservez la grille pour naviguer entre les semaines » est inutile.

### 2.8 Documents — ✅ avec réserves
- ✅ Filtres, « Pièces à renouveler », confidentialité, ajout.
- ⚠️ « 0 document » + « Page 1 » ; texte de confidentialité long (5 lignes) toujours visible ; formats acceptés (PDF, JPG, PNG, 10 Mo) différents de ceux de l'espace client (PDF, DOC, DOCX, XLS, XLSX, PNG, JPG, 15 Mo) — règle à unifier ou à justifier.

### 2.9 Facturation — ⚠️
- ✅ Trois colonnes « À préparer / À transmettre / À suivre », checklist avant transmission.
- ⚠️ « Créer une facture » en action principale sans prestation facturable.
- ⚠️ « Validés côté serveur lors de la transmission ».
- ⚠️ Lien vers les 4 sous-pages Matricia absent de la page : on ne comprend pas la différence entre « Facturation » (factures du prestataire à ses clients) et « Pré-relevé / Factures Matricia / Échéancier / Commissions » (ce que le prestataire doit à Matricia).

### 2.10 Pré-relevé Matricia — ❌
- Texte libre hors carte, non stylé : « Déclarations et décisions indépendantes », « Aucune déclaration dans ce périmètre », « Pré-relevés contradictoires », « Les PDF, l'envoi et les accusés de livraison sont suivis séparément dans chaque facture ».
- « Événements exigibles constatés sur le ledger » répété deux fois.

### 2.11 Factures Matricia — ❌ · 2.12 Historique des commissions — ❌
- Pages quasi identiques : titre, onglets, une carte « Aucune donnée enregistrée » et une phrase technique (« viennent uniquement du serveur », « immuables »).
- Cible : une seule page « Ce que je dois à Matricia » avec onglets (relevé du mois, factures, commissions) et un résumé chiffré (montant dû, prochaine échéance).

### 2.13 Échéancier — ❌
- « Aucune date n'est inventée », « lève le gel J+8 ».
- Formulaire « Demander un échéancier » toujours ouvert avec valeurs d'exemple (« 625,25 ») et bouton désactivé rose, alors qu'aucune facture n'existe.
- Cible : bouton « Demander un étalement » visible seulement s'il existe une facture éligible ; formulaire en fenêtre.

### 2.14 Votre qualification — ❌
- État contradictoire (1.5).
- Sous-menu « MON ESPACE PROFESSIONNEL » + carte « Revue de l'identité juridique requise » + carte nom d'organisation brut + « État du dossier » + « Processus transparent » + checklist + « Ce qui est vérifié » + avertissement « La qualification n'est pas une certification » : 8 blocs pour une seule information (où en est mon dossier, que dois-je faire).
- Cible : barre de progression en 5 étapes (entreprise, services, pièces, questionnaire, capacité) avec l'étape suivante en action principale ; statut d'examen seulement quand tout est soumis.

### 2.15 Questionnaire de qualification — ❌
- Impasse : « Démarrer un questionnaire » sans bouton ; explication du processus interne (« l'équipe référentiel Matricia doit publier ») ; « Sessions récentes » et « Questionnaire en cours » vides.
- Cible : intégrer à la qualification ; si aucun questionnaire n'est publié, une ligne « Aucun questionnaire requis pour vos services à ce jour » et rien d'autre.

### 2.16 Services & capacité — ⚠️
- ✅ Choix du domaine par tuiles, bloc capacité.
- ⚠️ Cinq lignes « À renseigner / Actualiser » identiques ; « Ajouter un service » (en-tête) et tuiles de domaine font la même chose ; sous-menu dupliqué.
- ⚠️ Domaine affiché par une lettre dans un carré (I, C, A, L…) : icônes à remplacer par des pictogrammes métier.

### 2.17 Certifications et références — ⚠️
- « 1 » isolé sous l'en-tête (compteur ou pagination orpheline).
- Deux sections vides avec « Ajouter une preuve » : préciser ce qui est attendu (exemples : ISO 9001, attestation CNSS, référence client).

### 2.18 Identité juridique — ⚠️
- ✅ Formulaire complet et utile (forme juridique, IF, RC, représentant, déclarations).
- ⚠️ Bandeau photo sur une page de formulaire ; nom brut d'organisation ; texte « responsables Provider », « revue indépendante », « Profil juridique versionné ».
- ⚠️ Deux actions finales (« Enregistrer une nouvelle version », « Soumettre à la revue indépendante ») : cible « Enregistrer » et « Envoyer pour vérification ».

### 2.19 Mon entreprise — ❌
- Libellé « Contrat partenaire » au-dessus du nom d'organisation (mauvais libellé) ; raison sociale = nom de fixture avec hexadécimal ; e-mail de test affiché comme contact comptabilité.
- Titre « Mon entreprise », fil « Mon entreprise › Sécurité », onglet « Sécurité » actif, sous-menu à gauche : quatre repères pour un seul écran.

### 2.20 Contrat partenaire Matricia — ⚠️
- « Non signé » sans action pour signer ; « Déposer une preuve » est la seule action ; phrases « Aucun document n'est inventé ici », « décision administrative ».
- Cible : statut, ce que cela bloque, l'action « Signer le contrat partenaire » ou « Contacter Matricia ».

### 2.21 Préférences — ✅ avec réserves
- ✅ Préférences d'intervention et notifications par canal.
- ⚠️ « Disponibilité actuelle: À renseigner » (typographie) ; sélecteurs de fréquence affichant « — » ; « Enregistrez chaque canal pour appliquer le rythme choisi » : un bouton global suffit.

### 2.22 Votre réputation — ⚠️
- ❌ Texte collé sans espace : « Compléter une pièceAjoutez… », « Actualiser votre capacitéMettez… », « Soigner vos livrablesUn objectif… » (mise en page cassée de la carte « Améliorer votre dossier »).
- ❌ Faute : « Un objectif clair et complets de fichiers renforcera des retours positifs ».
- ⚠️ « Retours reçus » et « Vos badges et reconnaissances » apparaissent deux fois (titre + onglet) ; slogan « Maroc plus durable ».

### 2.23 Marketing — ❌
- Trois formulaires complets ouverts (Kit de marque, Consentements, Créer une campagne) ; le sélecteur « Organisation » répété trois fois ; champs experts (« Domaine autorisé », « Hashtags approuvés », « Expressions interdites », « Claim public », « Motif de modification »).
- Cible : assistant en 3 étapes (ma marque → mes autorisations → ma première campagne) avec aperçu, et une vue « Mes campagnes » quand il en existe.

### 2.24 Messagerie sécurisée — ⚠️
- Titre et description répétés deux fois (en-tête puis corps).
- Trois colonnes dont une vide ; bloc « Notifications / Préférences » mélangé à la messagerie.

### 2.25 Mode Client — ⚠️ · 2.26 Mes achats — ❌
- Mode Client : concept mal expliqué (« passeport organisation », « bascule ») ; bouton rouge « Demander le Mode Client ».
- Mes achats : la page ne fait que renvoyer vers le Mode Client. Fusionner : une seule entrée « Acheter des services (Mode Client) » avec une explication en une phrase.

### 2.27 Incidents et litiges — ⚠️ · Nouveau litige — ❌
- Liste : « Aucun litige accessible » seulement ; aucune explication du processus.
- Nouveau litige : page dont le seul contenu dit que le prestataire ne peut pas ouvrir de litige, avec « Retour aux litiges » en action principale. La route ne doit pas être proposée au prestataire ; l'information tient en une ligne dans la liste.

---

## 3. Structure cible de l'espace sous-traitant

### 3.1 Menu (9 entrées)
1. **Accueil**
2. **Opportunités** (consultations, devis)
3. **Missions** (missions et livrables, contrats et avenants, planning, litiges)
4. **Facturation** (mes factures clients ; ce que je dois à Matricia : relevé, factures, commissions, échéancier)
5. **Documents**
6. **Messages**
7. **Mon profil professionnel** (qualification avec progression, services et capacité, certifications, identité juridique, réputation)
8. **Marketing**
9. **Mon entreprise** (équipe, sécurité, préférences et notifications, contrat partenaire, Mode Client et achats)

Suppression du sous-menu « MON ESPACE PROFESSIONNEL » ; sélecteur d'organisation dans la barre supérieure.

### 3.2 Accueil
- **Prestataire non qualifié** : progression de qualification (5 étapes, pourcentage, étape suivante en bouton), ce que la qualification débloque, contrat partenaire à signer.
- **Prestataire qualifié** :
  1. « À faire maintenant » : consultations à répondre (échéance), livrables à remettre, devis à réviser, factures à transmettre ;
  2. 4 indicateurs cliquables : consultations ouvertes, devis en cours, missions actives, montant à encaisser ;
  3. semaine en cours (planning compact) ;
  4. réputation (badges, derniers retours) ;
  5. ce que je dois à Matricia (montant, échéance).
- **Prestataire restreint** : ce qui est bloqué, pourquoi, comment demander un réexamen.

### 3.3 Règles de rédaction
- Aucun nom de fixture, identifiant, hash, terme d'implémentation ou mot anglais.
- Pas de phrases défensives (« aucune date n'est inventée ») : ces garanties sont dans le système.
- Une action principale par écran, en couleur primaire ; le rouge seulement pour le risque.
- Formulaires longs en fenêtre ou en assistant, jamais ouverts par défaut.
- FR et AR à parité.

---

## 4. Priorités de correction

| # | Gravité | Correction |
|---|---|---|
| 1 | ❌ | États cohérents : qualification (pas « en cours d'examen » si incomplet), contrat partenaire vs missions, services vs missions |
| 2 | ❌ | Réputation : texte collé et faute de la carte « Améliorer votre dossier » |
| 3 | ❌ | Missions : colonne mission = mission (pas jalon), doublons « Voir », cartes trompeuses |
| 4 | ❌ | Sélecteur d'organisation dans la barre supérieure, nom commercial lisible, suppression du bloc répété |
| 5 | ❌ | Suppression du vocabulaire défensif/technique (1.4), FR et AR |
| 6 | ❌ | Menu à 9 entrées, suppression du sous-menu, fusions (facturation Matricia, Mode Client + achats, questionnaire dans qualification, litiges dans missions) |
| 7 | ❌ | Facturation Matricia : une page à onglets avec résumé chiffré, échéancier en fenêtre conditionnelle, texte orphelin du pré-relevé |
| 8 | ❌ | Contrats : carte métier, détails techniques repliés |
| 9 | ❌ | Marketing : assistant en 3 étapes |
| 10 | ❌ | Nouveau litige : retirer la route du parcours prestataire |
| 11 | ⚠️ | Badge « profil complet » une seule fois (accueil, avec pourcentage) |
| 12 | ⚠️ | « Page 1 » orphelin, « 1 » orphelin, doublons de titres (Messagerie, Réputation) |
| 13 | ⚠️ | Gabarit d'en-tête unique, couleurs d'action, actions proposées seulement quand elles sont possibles |
| 14 | ⚠️ | Accueil cible (3.2) et ajout de l'accueil prestataire à la matrice visuelle |
