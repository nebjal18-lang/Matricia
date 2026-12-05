# Espace client — analyse du contenu, page par page (2026-12-04)

Source : captures et texte réellement rendu par l'audit local `9da048e9-427f-4551-b321-2d2c64b1fd63` (FR, 1280 px, organisation de recette « P05 E2E A »). Chaque page est jugée sur quatre critères : **objectif** (la page dit-elle à quoi elle sert ?), **contenu** (chaque texte est-il utile, exact et compréhensible par un dirigeant non technique ?), **structure** (hiérarchie, ordre, une action principale) et **cohérence** (données, vocabulaire et design identiques au reste de l'espace).

Barème : ✅ conforme · ⚠️ à reprendre · ❌ bloquant pour une version professionnelle.

---

## 1. Constats transverses

### 1.1 Vocabulaire technique exposé au client ❌
Phrases écrites pour des développeurs, incompréhensibles ou inquiétantes pour un client :

| Page | Texte affiché | Problème |
|---|---|---|
| Crédits | « solde calculé depuis le ledger immuable » | « ledger », « immuable » |
| Sites, projets et tâches | « Conversion en unités mineures sans virgule flottante. » | description d'implémentation |
| Sites, projets et tâches | « Motif du changement », « Code », « Code région » | champs de versionnement interne |
| Favoris | « L'éligibilité est toujours décidée côté serveur. » | « côté serveur » |
| Documents | « vérifiés côté serveur avant d'être partagés » | idem |
| Diagnostics | « Questionnaire versionné », « Prédiagnostic importé » | jargon de données |
| Récompenses | « Règles de récompense versionnées », « base de mesure », « ROI » | jargon |
| Contrats | « Identifiant de version contractuelle », « Empreinte du contrat », « Version du devis retenu » (UUID et hash) | données d'audit |
| Contrats | « Motif de version : Fixture E2E P25 » | donnée de test affichée comme contenu |
| Demandes | statut « Matching » | anglicisme interne |
| À traiter | « second facteur », « devise », « Proposer une règle » | vocabulaire d'administrateur |

Règle cible : aucun identifiant, hash, nom de table ou terme d'implémentation visible par défaut. Les preuves techniques restent disponibles dans un repli « Détails techniques » pour un usage d'audit.

### 1.2 Identité de l'organisation affichée en brut ❌
« P05 E2E A 565fe489-4f54-4693-a949-b5f5a62af61b » apparaît comme **titre** (Portefeuille), **nom d'abonnement** (Abonnement), **nom de compte de crédits** (Crédits), **nom affiché** (Mon entreprise) et en en-tête (Récompenses, Litiges, Abonnement). Même si la donnée est une fixture, le composant affiche le nom complet sans troncature ni nom commercial et répète l'organisation sur des pages où elle n'apporte rien (elle figure déjà dans le sélecteur).

### 1.3 Trois modèles d'en-tête concurrents ⚠️
1. Bandeau photo avec badge (Accueil, Demandes, Mon entreprise) ;
2. « ESPACE CLIENT » + titre + slogan « UN ENTREPRENEURIAT PLUS SEREIN » à droite (majorité) ;
3. Titre + nom brut de l'organisation à droite (Récompenses, Litiges, Abonnement) ; « MATRICIA » à droite sur Mon enveloppe Box.

Cible : un seul gabarit — sur-titre de rubrique, titre, une phrase d'objectif, une action principale à droite. Bandeau photo réservé à l'accueil.

### 1.4 Slogans décoratifs dans le contenu ⚠️
Accueil : 3 slogans (« Des partenariats d'aujourd'hui pour un Maroc plus grand demain », « TALENTS · PARTENARIATS · IMPACT · AUJOURD'HUI ET DEMAIN », « Le Maroc avance avec ses entreprises »). Ailleurs : « Des repères aujourd'hui pour construire demain », « Plus loin aujourd'hui, pour demain », « Une collaboration en toute confiance », « Plus loin ensemble / Chaque recommandation compte », « Plus qu'un abonnement, un accélérateur de possibilités », « Mieux se connaître pour aller plus loin ». Ces phrases occupent des cartes entières sans information. Cible : la signature de marque reste dans le pied de page ; aucune carte de slogan dans les écrans de travail.

### 1.5 Architecture : 18 entrées de menu, recouvrements ❌
- **Argent** éclaté sur 5 pages : Finances, Crédits & Boxes, Mon enveloppe Box, Achats groupés, Abonnement. « Abonnement, crédits et Boxes » et « Crédits, Boxes et avantages » ont presque le même titre et le même contenu.
- **Actions** en double : la carte « À reprendre maintenant » de l'accueil et la page « À traiter » montrent la même chose (« Aucune approbation ni message à traiter »).
- **Projets** en double : « Projets & missions » et « Sites, projets et tâches » (Portefeuille).
- Un dirigeant ne sait pas où aller. Cible : 8 à 9 entrées.

### 1.6 États vides non guidés ❌
Sur la base de recette, 11 pages sur 18 sont majoritairement « Aucun… ». Le problème n'est pas l'absence de données mais la manière : titres nus, liens soulignés en vrac, messages répétés (Favoris affiche deux fois la même phrase), cartes entières pour dire « rien ». Cible : un état vide = une phrase d'explication + une action principale (ou rien si aucune action n'est possible), et les sections vides se replient.

### 1.7 Cohérence visuelle des actions ⚠️
- Action principale tantôt bleue (Ouvrir un dossier, Ajouter un document, Nouveau message), tantôt rouge (Activer le compte de crédits, Utiliser une priorité), tantôt verte (Voir mes crédits).
- Finances : trois boutons de même niveau en bleu, rouge et vert.
- Liens d'action rendus en texte souligné brut (Crédits, Mon enveloppe Box, Contrats « Préparer mes signatures » dans un cadre).
Cible : une seule couleur pour l'action principale, un style secondaire unique, le rouge réservé aux actions risquées ou destructives.

---

## 2. Analyse page par page

### 2.1 Accueil (`/tableau-de-bord`) — ❌
**Objectif attendu (Gold Master)** : santé de l'entreprise, actions, essai/plan, Box/crédits, diagnostics, anomalies, opportunités, RFQ/devis, projets, contrats, calendrier.
**Contenu réel** : « Votre demande en cours », « À reprendre maintenant », « Décisions attendues », « L'avancement de vos projets » (graphique), « Comparer ce qui compte », « Documents à examiner », « Prochain jalon », « Messages non lus », 3 slogans.
- ❌ **Donnée fausse** : « Missions actives 2 » mais « Prochain jalon : Aucun jalon ouvert », alors que Projets & missions affiche « Jalon P25 1 — En attente » et 2 livrables à valider.
- ❌ **Contradiction** : « Décisions attendues : aucune décision de livrable en attente » alors que 2 livrables attendent une validation (Projets & missions).
- ⚠️ « À reprendre maintenant » : compteur 0 mais lien « Approbations requises → » mis en avant ; la phrase « reprenez-la ci-contre » ne pointe vers rien ; « Analyser mon entreprise » est un lien collé au texte.
- ⚠️ « Votre demande en cours » répète l'action « Décrire un besoin » déjà dans le bandeau.
- ⚠️ Graphique : un bloc vert unique pour 0 / 0 / 2 ; légende « Une vision claire pour garder le cap » sans information.
- ⚠️ « Comparer ce qui compte » : grande carte vide, pertinente seulement avec des devis.
- ❌ Absents : état de santé/priorités du diagnostic, recommandations et opportunités, crédits/Box/abonnement, calendrier des échéances.

### 2.2 Bilans (`/client/diagnostics`) — ⚠️
- ❌ Bouton bleu **sans libellé visible** dans « Historique de mes diagnostics » (le texte « Commencer le questionnaire » existe pour les lecteurs d'écran mais n'est pas visible).
- ⚠️ États contradictoires : badge « Brouillon enregistré » + titre « Commencer un diagnostic » + bouton « Reprendre le questionnaire » + bouton « Commencer le questionnaire ». Il faut un seul état : « Reprendre votre diagnostic (brouillon du …) ».
- ⚠️ « Calculer la santé globale » — la fonction la plus utile — est repliée en bas de page.
- ⚠️ « À faire maintenant » est un titre sans contenu.
- ⚠️ « Mes ressources utiles » : trois liens (Évolution, Solutions recommandées, Assistance humaine) sans explication.

### 2.3 Demandes & devis (`/client/demandes`) — ✅ avec réserves
- ✅ Structure claire : à compléter / offres à comparer / questions, liste filtrable, comparaison, création depuis le bilan.
- ⚠️ « Aucun élément à afficher pour le moment » répété 3 fois ; « Questions à répondre » affiche seulement « Messages ».
- ⚠️ Filtre de statut : 14 valeurs dont « Matching », « Revue client », « Aucun prestataire disponible » — trop détaillé pour un client ; regrouper en 4 à 5 états (Brouillon, En consultation, Offres reçues, Contractée, Close).
- ⚠️ Slogan « Des repères aujourd'hui pour construire demain » sous une illustration.

### 2.4 Projets & missions (`/client/missions`) — ✅ avec réserves
- ✅ « Vos prochaines validations » en tête, frise de jalons, documents et échanges du dossier.
- ⚠️ « Jalon P25 1 » et « En attente » affichés deux fois de suite.
- ⚠️ « Décisions à prendre : Aucun élément » alors que 2 livrables sont en attente juste au-dessus — définition incohérente de « décision ».
- ⚠️ Pas de nom de mission, de prestataire, de montant ni d'échéance visibles en tête du dossier.

### 2.5 Documents (`/client/documents`) — ⚠️
- ✅ Recherche, tableau, zone « À traiter », dépôt.
- ⚠️ Statut « Analyse en cours » en rouge sans durée ni explication ; un client lit une erreur.
- ⚠️ Zone de dépôt affichée puis phrase « Le dépôt de fichiers se fait depuis le dossier de demande ou de mission » : la zone est trompeuse si elle n'accepte pas de dépôt ici.
- ⚠️ « Autorisations de partage demandées » en tête de page alors que c'est un cas rare ; à replier quand vide.

### 2.6 Messages (`/messagerie`) — ⚠️
- ⚠️ Trois colonnes dont deux vides (« Sélectionnez une conversation… », « Contexte du dossier »). Vide : une seule carte d'explication suffit.
- ⚠️ « 0 fil(s) correspondant(s) » : formulation technique.
- ⚠️ « Nouveau message » sans destinataire évident : préciser « depuis une demande ou une mission ».

### 2.7 Finances (`/client/finances`) — ✅ avec réserves
- ✅ Trois familles bien séparées (Matricia, prestataires, crédits), texte « Comprendre votre situation » utile.
- ⚠️ Trois boutons de couleurs différentes ; « Voir mes missions » pour des factures prestataires est un libellé trompeur.
- ⚠️ « Vos options » duplique les trois cartes du haut.
- ⚠️ Pas de chiffre : ni solde dû, ni prochaine échéance, ni total payé.

### 2.8 Récompenses (`/client/recompenses`) — ⚠️
- ⚠️ Titre « Récompenses, parrainage et ROI » : « ROI » non compris par tous.
- ⚠️ Badges « En cours » sans critère ni progression visible.
- ⚠️ « Le lien apparaît après création d'un code d'invitation » : quelle action le crée ? Le bouton s'appelle « Inviter un contact ».
- ⚠️ Lien « العربية » isolé et nom brut de l'organisation en en-tête.

### 2.9 Mon entreprise (`/organisation`) — ✅ avec réserves
- ✅ Onglets clairs (profil, personnes, sécurité), actions explicites.
- ❌ « Nom affiché : P05 E2E A 565fe489-… » : un nom d'affichage ne doit jamais contenir d'identifiant.
- ⚠️ Aucune information d'entreprise (ICE, ville, secteur, taille, état de vérification) visible dans le profil.

### 2.10 À traiter (`/client/actions`) — ❌
- Une seule ligne « Aucune approbation ni message à traiter » puis « Approbations multi-personnes » et « Règles d'approbation de l'entreprise » avec « second facteur », « devise », « Proposer une règle ».
- La page mélange une boîte de réception d'actions (utile) et la configuration des règles d'approbation (réglage d'administrateur, à placer dans Mon entreprise).

### 2.11 Contrats (`/client/contrats`) — ❌
- Titre « Contrat — objet à préciser » : aucun objet métier, aucun prestataire nommé.
- UUID de contrat en tête de carte, identifiant de version, hash, version de devis : données d'audit en premier plan.
- « Motif de version : Fixture E2E P25 » (donnée de test) — le composant doit masquer le motif interne.
- Message alarmant « Ce contrat a été activé sans preuve de signature vérifiée… ne peut plus être envoyé au circuit de signature » : technique, sans action proposée.
- « Préparer mes signatures » rendu comme un lien dans un cadre pleine largeur.
- Contenu attendu en tête : objet, prestataire, montant, statut lisible (« Actif — signé le … » / « À signer »), prochaine échéance, mission liée, documents.

### 2.12 Litiges (`/client/litiges`) — ❌
- Deux boutons « Ouvrir un litige » (en-tête + bouton bleu pleine largeur).
- Titre « Litiges et assistance » mais aucune assistance proposée ; aucune explication du processus (délais, médiation, preuves).

### 2.13 Sites, projets et tâches (`/client/portefeuille`) — ❌
- Titre de page « Portefeuille Client » différent du menu « Sites, projets et tâches » ; sous-titre = nom brut de l'organisation.
- Quatre formulaires complets ouverts d'emblée (site, projet, tâche, budget) avec champs internes (Code, Code région, Motif du changement, Bibliothèque, « unités mineures sans virgule flottante »).
- « Bibliothèque de recette locale » répété trois fois dans une liste.
- Cible : liste des sites/projets/tâches ; formulaires dans des fenêtres ouvertes par « Ajouter un site / un projet / une tâche » ; champs internes calculés automatiquement.

### 2.14 Crédits & Boxes (`/client/credits`) — ❌
- Titre « Crédits, Boxes et avantages » + sous-titre technique (« ledger immuable »).
- Sections nues (h2 sans carte), liens soulignés en vrac (« Configurer ma Box selon les règles de mon offre », « Suivre les livraisons et les accusés de réception »).
- Bouton rouge « Activer le compte de crédits » : rouge = danger ; action principale à mettre en couleur primaire avec explication de ce qu'elle déclenche.

### 2.15 Mon enveloppe Box (`/client/boxes/mon-enveloppe`) — ❌
- Un paragraphe puis quatre liens soulignés (« Réalisation et liste d'attente », « Configuration des enveloppes », « Demandes de remboursement », « Revenir au début »).
- « Revenir au début » ne dit pas où il mène. Libellé « MATRICIA » isolé à droite de l'en-tête.

### 2.16 Achats groupés (`/client/achats-groupes`) — ❌
- « Aucun groupe d'achat pour le moment » + « Opérations autorisées » + « Réserver des unités » (replié). Aucune explication de ce qu'est un achat groupé ni de son intérêt.

### 2.17 Abonnement (`/client/abonnement`) — ⚠️
- Le nom de l'organisation sert de nom d'abonnement ; « Crédits disponibles · — » et « — — » (valeurs vides affichées comme tirets).
- « Aucun abonnement n'est encore créé » arrive en bas, alors que c'est l'information principale ; l'action « Initialiser l'essai de 30 jours » doit être en tête.
- Onglets « Mes crédits » et « Boxes » dupliquent la page Crédits.

### 2.18 Favoris (`/client/favoris`) — ❌
- La même phrase « Aucun fournisseur favori… » apparaît deux fois (carte « Ajouter un favori » et section « Mes favoris »).
- « L'éligibilité est toujours décidée côté serveur » : texte technique.

---

## 3. Structure cible du tableau de bord client

### 3.1 Menu (9 entrées)
1. **Accueil**
2. **Bilan & priorités** (diagnostics, santé, recommandations)
3. **Demandes & devis**
4. **Projets** (missions, jalons, livrables, contrats, sites et tâches en onglets)
5. **Documents**
6. **Messages**
7. **Finances** (onglets : Factures, Abonnement, Crédits & Box, Achats groupés)
8. **Mon entreprise** (profil, personnes, règles d'approbation, sécurité)
9. **Aide & litiges**

Récompenses et Favoris : sous « Plus » ou dans Mon entreprise. « À traiter » devient la boîte d'actions de l'accueil, avec un compteur dans l'en-tête.

### 3.2 Accueil
1. **Bandeau** : bonjour + nom commercial + une action principale contextuelle.
2. **« À faire maintenant »** : 1 à 3 actions réelles, triées par urgence (livrable à valider, devis à comparer, contrat à signer, brouillon à terminer, diagnostic à faire), chacune avec échéance et bouton.
3. **Quatre indicateurs cliquables** : demandes en cours, devis à examiner, missions actives (avec prochain jalon réel), montant à régler.
4. **Santé de l'entreprise** : 2–3 priorités du dernier bilan, recommandations, accès au bilan ; si aucun bilan : invitation au prédiagnostic.
5. **Calendrier** : 5 prochaines échéances (jalons, paiements, renouvellements).
6. **Activité récente** : derniers messages et documents.
7. **Abonnement / crédits** : une ligne compacte (plan, essai restant, solde).
Les cartes sans donnée se masquent ; si tout est vide, un écran d'accueil unique en trois étapes.

### 3.3 Règles de rédaction
- Phrases courtes, vouvoiement, verbe d'action en tête des boutons.
- Aucun identifiant, hash, code, nom de fixture ou terme d'implémentation par défaut.
- Statuts lisibles et regroupés (4 à 6 états visibles par objet).
- FR et AR rédigés à parité, RTL vérifié.

---

## 4. Priorités de correction

| # | Gravité | Correction |
|---|---|---|
| 1 | ❌ | Accueil : prochain jalon et décisions attendues lisent les mêmes données que Projets & missions |
| 2 | ❌ | Bilans : libellé visible du bouton d'historique ; état unique brouillon/commencer |
| 3 | ❌ | Masquer identifiants, hash, motifs internes et noms techniques (Contrats, Portefeuille, Abonnement, Crédits, Mon entreprise) |
| 4 | ❌ | Remplacer le vocabulaire technique listé en 1.1 |
| 5 | ❌ | Menu à 9 entrées, fusion Finances/Abonnement/Crédits/Box/Achats groupés, « À traiter » dans l'accueil, règles d'approbation dans Mon entreprise |
| 6 | ❌ | Contrats : carte métier (objet, prestataire, montant, statut, échéance), détails techniques repliés |
| 7 | ❌ | Portefeuille : listes + formulaires en fenêtre, champs internes calculés |
| 8 | ⚠️ | Gabarit d'en-tête unique, suppression des cartes de slogan |
| 9 | ⚠️ | États vides guidés, sections vides repliées, doublons supprimés (Litiges, Favoris, Demandes) |
| 10 | ⚠️ | Couleurs d'action unifiées |
| 11 | ⚠️ | Accueil cible (section 3.2) |
