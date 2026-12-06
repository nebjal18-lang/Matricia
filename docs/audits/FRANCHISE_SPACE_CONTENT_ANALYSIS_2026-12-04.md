# Espace franchisé — analyse du contenu, page par page (2026-12-04)

Source : captures et texte réellement rendu par l'audit local `9da048e9-427f-4551-b321-2d2c64b1fd63` (`reports/franchise-fr-1280.json`, champ `rows[].text`, et `franchise-ar-1280.json`), compte franchisé de recette (bibliothèque « Bibliothèque de recette locale », territoire « Territoire E2E isolé »). 24 pages statiques rendues (statut 200, sans défaut technique). Les routes dynamiques (`[...slug]`, `services/[serviceId]`, `questionnaires/[questionnaireId]`, `questions/[questionId]`, `documents/[documentId]`, `finance/releves/[closureId]`, `fournisseurs/contrats/[decisionId]`, `invitations/[invitationId]`, `validations/[bucket]`) ne sont pas rendues par la matrice statique (`dynamic-id-required`) et relèvent de l'audit dynamique.

Critères : **objectif**, **contenu** (utile, exact, compréhensible par un professionnel non technique), **structure** (hiérarchie, une action principale), **cohérence** (données, vocabulaire, design).
Barème : ✅ conforme · ⚠️ à reprendre · ❌ bloquant pour une version professionnelle.

**Verdict global** : 3 pages correctes (Recherche, Banque de questions, Messagerie avec réserves), 9 à reprendre, 12 bloquantes. L'espace franchisé est complet fonctionnellement mais écrit pour un auditeur : chaque page répète deux à trois fois qu'elle est « limitée à votre bibliothèque mandatée », expose des codes internes (`E2E_LOCAL_…`, `FRANCHISE_SUPERVISION_V1`, `FRANCHISEE`, `DRAFT`, `RFQ`) et un menu de 17 entrées pour un métier qui tient en 9 rubriques.

---

## 1. Constats transverses

### 1.1 Bandeau de périmètre répété sur chaque page ❌
Sur 21 pages sur 24, le texte commence par « Vous voyez uniquement votre bibliothèque mandatée. Toutes les catégories, services, questionnaires et règles affichées appartiennent à votre bibliothèque mandatée. Bibliothèque de recette locale ». Il est répété une seconde fois en bas de page dans un encadré « Périmètre du mandat … Ce périmètre détermine les contenus que vous pouvez créer, soumettre à validation et diffuser à vos clients », puis une troisième fois dans « Rappels importants » et « Rappels de sécurité » (mêmes quatre phrases, deux fois de suite sur Périmètre et Relances). Sur Créer un service et Mes soumissions, la phrase revient en plus dans la barre d'actions (« Soumettre à validation · Vous voyez uniquement votre bibliothèque mandatée »). Le nom de la bibliothèque est déjà dans la barre supérieure (pastille « Bibliothèque mandatée »).

### 1.2 Menu à 17 entrées et doublon de page ❌
Accueil, Ma bibliothèque, Services, Questions & questionnaires, Règles, Validations, Mon périmètre, Fournisseurs, Demandes, Qualité, Performance, Relances, Marketing, Documents, Messages, Gouvernance, Finance. `/franchise/reseau` et `/franchise/fournisseurs` affichent exactement la même page (« Réseau de professionnels de votre bibliothèque »). Le dock mobile ajoute un libellé différent (« Contenus ») pour la bibliothèque.

### 1.3 Vocabulaire défensif et technique ❌

| Page | Texte affiché |
|---|---|
| Inviter un client / un professionnel | « La demande crée une invitation traçable valable 30 jours et la place dans la file d'envoi. Le succès de ce formulaire ne confirme pas la remise d'un email. Aucun rôle ni droit économique n'est accordé. » ; « Suivi réel des invitations » ; « Demander l'envoi de l'invitation » |
| Résumé quotidien | « Territoire et mandat contrôlés — L'accès est recalculé côté serveur. Une révocation de rôle, un mandat inactif ou un territoire non concordant bloque la lecture et l'envoi. » ; « Franchise · E2E_9DA048E9427F4551B321 » ; « Indiquez pourquoi cette nouvelle version de configuration est créée. » ; « Enregistrer la version » |
| Documents | « Stockage sécurisé — Accès contrôlés et tracés. Les prestataires déposent les pièces. Ce coffre présente les documents liés aux services du mandat autorisé. » ; « Aucun accès à une autre bibliothèque n'est proposé. » |
| Finance | « Aucun document financier n'est exposé dans cette interface franchisé. » ; « Aucun montant, solde ou donnée financière n'est affiché sans une confirmation de vos droits d'accès. » ; « Les documents, calculs et décisions sont contrôlés et versionnés. » ; « Les accords internes de partage de profits ne sont pas accessibles depuis cette interface. » |
| Gouvernance | « Territoire FRANCHISEE » ; « Mandat actif v1 E2E_LOCAL_31EC6ED9BE5D47CA » ; « Vous ne pouvez pas auto-valider : la double validation s'applique. » ; « dans l'historique chargé » |
| Qualité | « Soumettez selon le dispositif de contrôle applicable. » ; « Vous ne pouvez pas auto-valider. La double validation s'applique… » |
| Performance | « Méthodologie FRANCHISE_SUPERVISION_V1 » ; « Aucun objectif versionné n'est encore mesuré » ; « Aucun indicateur hors périmètre n'est exposé. » (deux fois) ; formules « Conversion : demandes avec prestataire sélectionné / demandes ayant une consultation » en clair |
| Questionnaires (liste et nouveau) | « Créer un questionnaire versionné — Créez un brouillon bilingue lié à une release éditable avec sa première section immuable. E2E_LOCAL_31EC6ED9BE5D47CA » ; « Version du moteur », « Version de la politique », « Clé de la première section », « Je confirme la release… » |
| Règles | « Créer une règle booléenne versionnée — Créez un prédicat déterministe sur une question et une action typée. La règle reste DRAFT jusqu'à validation. » ; « Clé de règle », « Bloquer la RFQ » ; « Le contrat permet les groupes AND/OR » ; « Définition technique avancée », « Référence du contrat » |
| Créer un service | « Clé technique » |
| Bibliothèque | « Historique des publications E2E_LOCAL_31EC6ED9BE5D47CA.V1PUBLISHED » ; « Les versions publiées sont immuables. » |
| Mes soumissions | « Timeline de revue » ; « 0 résultat(s) · 1/1 » |
| Messagerie | « Chaque conversation privée Client/Prestataire conserve ses participants. » ; « Aucune conversation correspondante sur cette page. » |
| Services | « Bibliothèque de recette locale · E2E_LOCAL_31EC6ED9BE5D47CA_SERVICE » |

Règle cible : dire ce que le franchisé peut faire et ce qui va se passer ; les garanties d'intégrité restent dans le système, pas dans le texte.

### 1.4 États contradictoires ❌
- **Mon périmètre** : « Mandat FRANCHISEE · État Actif » à côté de « Ce que vous pouvez faire : Les droits de votre mandat apparaîtront ici lorsqu'ils seront disponibles ». Un mandat actif a forcément des droits.
- **Mes soumissions** : compteurs « Éléments approuvés 0 » et « Publications 1 » sans distinction claire, panneau « Revue de l'élément sélectionné » affichant « Rien à traiter » puis une timeline, un « Dernier commentaire » et « Voir la version approuvée » alors qu'aucun élément n'est sélectionné.
- **Accueil** : chaque indicateur porte « Source : Validations » et la page affiche les onglets « Mandat 1 · Standard / Mandat 2 · Standard » en plus du sélecteur de mandat de la barre.

### 1.5 Pagination orpheline ⚠️
« 1 » seul sous les tableaux vides (Demandes, Documents, Fournisseurs, Qualité, Relances) et « 0 résultat(s) · 1/1 » (Questionnaires, Questions, Règles, Mes soumissions).

### 1.6 Deux modèles d'en-tête ⚠️
Bandeau photo (Accueil, Mon périmètre, Finance) et en-tête standard ailleurs ; la pastille « Vous voyez uniquement votre bibliothèque mandatée » apparaît en badge d'en-tête sur certaines pages seulement.

### 1.7 Couleurs d'action ⚠️
Bouton principal rose (`--home-action`) sur l'accueil et la bibliothèque, violet (`--client-cta`) ailleurs ; actions secondaires menthe ou pêche sans signification (« franchise-tool-mint », « franchise-tool-peach »).

### 1.8 États vides non guidés ⚠️
« Rien à traiter dans votre bibliothèque mandatée. », « Aucune décision de gouvernance n'est en cours », « Aucun document financier n'est exposé » : constat sans action ni explication de ce qui fera apparaître le contenu.

---

## 2. Analyse page par page

### 2.1 Accueil (`/franchise/accueil`) — ❌
Titre « Préparez vos contenus ». 4 indicateurs utiles (Brouillons à compléter, Soumissions en validation, Retours Matricia, Versions publiées) mais chacun suffixé « Source : Validations ». Onglets « Mandat 1 · Standard / Mandat 2 · Standard » en doublon du sélecteur. Parcours en 7 étapes pédagogique. Il manque un bloc « À faire maintenant » qui dise quoi faire ensuite (corriger un retour, finaliser un brouillon, ou créer le premier service).

### 2.2 Ma bibliothèque (`/franchise/bibliotheque`) — ⚠️
Arborescence claire et couverture FR/AR utile (« FR 1/1 AR 1/1 »). À reprendre : bandeau de périmètre, code de publication « E2E_LOCAL_…V1PUBLISHED », « Les versions publiées sont immuables. ».

### 2.3 Services (`/franchise/services`) — ⚠️
Tableau complet (version, langues, complétude, état, prochaine action). Code « E2E_LOCAL_…_SERVICE » dans la fiche ; mention « La sélection groupée n'est pas disponible ; ouvrez chaque service via le lien. » ; pagination « 1 · 1/1 ».

### 2.4 Créer un service (`/franchise/services/nouveau`) — ⚠️
Assistant en 6 étapes, aperçu client utile. « Clé technique » ; bandeau de périmètre répété dans la barre d'actions.

### 2.5 Questions & questionnaires (`/franchise/questionnaires`) — ❌
Formulaire de création ouvert par défaut avec code de bibliothèque, « release éditable », « première section immuable », « Version du moteur », « Version de la politique ». Trois boutons « Ajouter un questionnaire » sur la même page.

### 2.6 Construire un questionnaire (`/franchise/questionnaires/nouveau`) — ❌
Même vocabulaire de release et de moteur ; case de confirmation « Je confirme la release… ».

### 2.7 Banque de questions (`/franchise/questions`) — ✅ avec réserves
Page courte et claire ; seule réserve : « 0 résultat(s) · 1/1 ».

### 2.8 Règles (`/franchise/regles`) — ❌
« règle booléenne versionnée », « prédicat déterministe », « DRAFT », « RFQ », « Clé de règle », code de bibliothèque.

### 2.9 Constructeur de règle (`/franchise/regles/nouvelle`) — ❌
« Le contrat permet les groupes AND/OR, comparaisons, scores et dépendances. », « Définition technique avancée », « Référence du contrat ».

### 2.10 Mes soumissions (`/franchise/validations`) — ❌
Voir 1.4 : panneau de revue incohérent sans sélection, compteurs ambigus, « Timeline de revue », état vide sans action.

### 2.11 Mon périmètre (`/franchise/perimetre`) — ❌
Contradiction « Actif » / droits absents ; type de mandat affiché en code « FRANCHISEE » ; rappels dupliqués.

### 2.12 Réseau de professionnels (`/franchise/fournisseurs`, `/franchise/reseau`) — ⚠️
Indicateurs et filtres complets. Deux URL pour la même page ; « Chaque dossier et chaque permission d'accès restent dans le périmètre autorisé… » à la place d'une aide utile ; « 1 » orphelin.

### 2.13 Inviter un client / un professionnel — ⚠️
Formulaire complet (individuel et CSV). Texte d'explication défensif (1.3), « Suivi réel des invitations ».

### 2.14 Demandes du périmètre (`/franchise/demandes`) — ⚠️
Filtres et parcours en 6 étapes clairs. Rappels de périmètre en bas, « 1 » orphelin.

### 2.15 Relances et pipeline (`/franchise/relances`) — ⚠️
Compteurs par échéance utiles ; rappels « importants » et « de sécurité » identiques affichés l'un sous l'autre.

### 2.16 Résumé quotidien (`/franchise/digest`) — ❌
Code de territoire « E2E_9DA048E9427F4551B321 », bloc « recalculé côté serveur », formulaire de versionnage (« Enregistrer la version »).

### 2.17 Qualité et plans correctifs (`/franchise/qualite`) — ⚠️
Structure claire ; « dispositif de contrôle applicable », « auto-valider ».

### 2.18 Performance (`/franchise/performance`) — ❌
Code de méthodologie, formules en clair, « Aucun indicateur hors périmètre n'est exposé » deux fois, lien « Voir la méthodologie » qui mène à la page Gouvernance.

### 2.19 Marketing (`/franchise/marketing`) — ❌
Nom brut d'organisation de recette répété 4 fois (« P05 E2E rôles P24-P26 9da048e9… »), « Enregistrer le brouillon versionné », « Demander la revue centrale », « Domaine autorisé », « Motif de modification ». Le panneau vient d'un composant partagé admin/prestataire (`modules/admin/screens/marketing-autopilot/marketing-panel.tsx`, libellés écrits en dur).

### 2.20 Documents et renouvellements (`/franchise/documents`) — ⚠️
Calendrier des renouvellements utile ; texte de coffre défensif ; « Aucun historique d'accès disponible ici pour le moment. ».

### 2.21 Messagerie sécurisée (`/franchise/messages`) — ✅ avec réserves
Page sobre. Réserves : phrase sur les « conversations privées Client/Prestataire » et état vide « sur cette page ».

### 2.22 Mandat et gouvernance (`/franchise/gouvernance`) — ❌
Nom de bibliothèque répété deux fois, « Territoire FRANCHISEE », code de mandat, « auto-valider », « historique chargé ».

### 2.23 Finance (`/franchise/finance`) — ❌
Quatre phrases défensives pour un état vide ; aucune indication de quand un relevé apparaîtra.

### 2.24 Recherche (`/franchise/recherche`) — ✅
Page simple, consigne claire.

---

## 3. Structure cible de l'espace franchisé

### 3.1 Menu (9 entrées)
1. **Accueil**
2. **Ma bibliothèque** (onglets : Vue d'ensemble, Services, Questions & questionnaires, Règles)
3. **Mes soumissions** (validations par étape)
4. **Réseau de professionnels** (professionnels, invitations clients et professionnels)
5. **Demandes** (onglets : Demandes, Relances)
6. **Qualité et performance** (onglets : Qualité, Performance)
7. **Marketing**
8. **Messages**
9. **Mon mandat** (onglets : Mon périmètre, Gouvernance, Documents, Finance)

Ancienne URL `/franchise/reseau` (et ses sous-pages) redirigée vers `/franchise/fournisseurs` en conservant les paramètres. Les autres URL restent valides et deviennent des onglets de leur rubrique. Le dock mobile reprend les mêmes rubriques et libellés.

### 3.2 Accueil
1. « À faire maintenant », calculé côté data : retours Matricia à corriger, puis brouillons à finaliser, puis éléments en examen ; à défaut « Créez votre premier service » ou « Votre bibliothèque est à jour ». Jamais vide.
2. 4 indicateurs cliquables (brouillons, en validation, retours, publiés) sans mention de source.
3. Parcours de création à la publication.
4. File de travail et actions rapides.

### 3.3 Règles de rédaction
- Aucun nom de fixture, identifiant, code (`E2E_…`, `FRANCHISEE`, `DRAFT`, `RFQ`), hash ou terme d'implémentation (release, prédicat, moteur, côté serveur).
- Le périmètre se dit une fois, dans la barre supérieure ; pas de phrase défensive.
- Une action principale par bloc, en couleur primaire unique ; les autres actions en secondaire neutre.
- Un état vide dit ce qui fera apparaître le contenu et propose l'action quand elle existe.
- FR et AR à parité.

---

## 4. Priorités de correction

| # | Gravité | Correction | Statut |
|---|---|---|---|
| 1 | ❌ | États cohérents calculés côté data : droits d'un mandat actif, panneau de revue sans sélection, compteurs « Approuvés, à publier » / « Publiés » | Fait |
| 2 | ❌ | Suppression du bandeau de périmètre répété (1.1) et des rappels dupliqués | Fait |
| 3 | ❌ | Suppression des identifiants et codes affichés (bibliothèque, publication, service, territoire, mandat, méthodologie, sévérité) | Fait ; noms de recette (« Bibliothèque de recette locale », « P05 E2E rôles… ») = données de fixture partagées par plus de 10 helpers E2E, non modifiées |
| 4 | ❌ | Vocabulaire défensif et technique FR + AR (1.3) | Fait |
| 5 | ❌ | Menu à 9 entrées, onglets de rubrique, redirection de `/franchise/reseau` | Fait |
| 6 | ⚠️ | Gabarit d'en-tête unique | Fait |
| 7 | ❌ | Marketing : libellés techniques du panneau partagé | Fait dans le composant partagé `modules/admin/screens/marketing-autopilot/marketing-panel.tsx` (FR et AR, profite aussi aux espaces admin et prestataire). Le nom d'organisation affiché reste celui des données de recette |
| 8 | ⚠️ | Pagination orpheline (« 1 », « 0 résultat(s) · 1/1 ») | Fait |
| 9 | ⚠️ | États vides guidés (soumissions, finance, documents, performance, messages, gouvernance) | Fait |
| 10 | ⚠️ | Couleurs d'action unifiées | Fait |
| 11 | ⚠️ | Accueil cible (3.2) | Fait |
