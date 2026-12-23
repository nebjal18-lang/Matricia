# Audit de l'espace Franchisé — 2026-12-21

- **Cible** : https://matricia-domain.vercel.app (production Vercel), code de la branche par défaut `6b6c03d1`.
- **Accès** : bouton de démonstration « Franchisé » de `/fr/connexion` (organisation de démo, franchise « Communication, marketing et création », territoire « Souss-Massa (démo) »).
- **Méthode** :
  - navigation en lecture seule (GET), sans aucune soumission de formulaire ni mutation ;
  - crawl automatique de 90 pages `/fr/franchise/**` (Playwright avec axe-core WCAG A/AA, console, réseau, détection de codes bruts et de jargon) ;
  - revue visuelle de toutes les captures ;
  - passe mobile 360 px et passe arabe (desktop et 360 px) sur 14 pages clés ;
  - recoupement avec le code source.

## Synthèse

| Gravité | Nombre | Résumé |
|---|---|---|
| P0 — bloquant production | 7 | Réglages internes du worker exposés au franchisé, contradictions de statut (« Vérifiée » / « aucune décision »), traduction arabe absente du contenu métier, codes techniques affichés, lien « Renouvellements » cassé, données « démo » visibles, finance vide et non pilotable |
| P1 — majeur | 16 | Compteurs incohérents entre pages, tableaux tronqués, formulaires techniques (règles, questionnaires), surcharge d'onglets, aucun titre de page, pages de 10 000 à 19 000 px, hiérarchie des boutons |
| P2 — finition | 14 | Espaces manquants, pluriels « (s) », dates ISO, sidebar non pleine hauteur, couleurs de badges, watermark, cartes décoratives |

**Points positifs mesurés** :
- 89 pages sur 90 répondent en HTTP 200 ; aucune erreur console ni erreur JS ; aucune requête réseau en 4xx/5xx ;
- aucun débordement horizontal, ni sur desktop ni à 360 px ;
- `dir="rtl"` et `lang="ar"` sont corrects sur toutes les pages arabes ;
- axe signale seulement 2 violations (voir P1-14).

Le socle technique tient. **Le problème est l'expérience** : l'espace expose au franchisé la mécanique interne de la plateforme (codes, paramètres de worker, JSON, versions) au lieu de lui donner des décisions simples.

---

## P0 — Bloquant production

### F-P0-1 — Paramètres techniques du moteur de relance exposés au franchisé
**Page** : `/fr/franchise/relances`, bloc « Règles de relance versionnées ».

Le franchisé voit et peut soumettre :
- « Bail worker (secondes) : 120 » ;
- « Délais des rappels (minutes, séparés par virgules) : 0,1440,4320 » ;
- « Délais de reprise (minutes) : 15,60,240 » ;
- l'énumération brute `FRANCHISEE` ;
- un champ texte libre « Fuseau horaire : Africa/Casablanca » pour chaque prospect.

Les « Exécutions récentes » affichent une « Prochaine tentative » sur des jobs « Réussi » et « 1 tentatives ».
- Libellés : `apps/web/modules/franchise/screens/relances/messages.ts:2` (`lease:"Bail worker (secondes)"`, `delays`, `retries`).

**À faire** :
- réserver ces paramètres à l'admin ;
- côté franchisé, proposer un choix simple (« Relancer après : 1 jour / 3 jours / 1 semaine ») et un fuseau horaire en liste fermée ;
- masquer « Prochaine tentative » pour un job terminé ;
- accorder correctement « 1 tentative ».

### F-P0-2 — Statuts contradictoires sur un même fournisseur
**Page** : `/fr/franchise/fournisseurs/:id` (Atlas Logistique Souk).

Sur une même page, le dossier est à la fois :
- « Statut global : Vérifiée » et « Décision de qualification : ✓ Vérifiée » ;
- **et** « Aucune décision de qualification n'est encore disponible pour ce dossier » ;
- **et** « Ce prospect n'est pas encore relié à une organisation prestataire » ;
- **et** « Non renseigné » pour les services, la capacité, la zone et la disponibilité.

La liste `/fr/franchise/fournisseurs` affiche aussi « 0 professionnels actifs » et « 0 qualifiés » alors qu'une ligne est « Vérifiée ».

Autres défauts de la page :
- Le sélecteur « Organisation » du rapprochement est **pré-rempli avec une autre société** (« Détroit Soft Services ») : un clic sur « Enregistrer le lien explicite » relierait le mauvais dossier.
- Le bouton « Ouvrir le dossier fournisseur » est affiché sur le dossier lui-même : le lien est circulaire.

**À faire** :
- dériver un statut unique côté serveur, avec un seul libellé (« Prospect non relié », « En qualification » ou « Qualifié ») ;
- ne pas pré-sélectionner d'organisation (option vide « Choisir… » obligatoire) ;
- supprimer le bouton circulaire.

### F-P0-3 — Version arabe : le contenu métier n'est pas traduit
L'interface est traduite (navigation, titres), mais **tout le contenu de la bibliothèque reste en français** en `/ar` :
- services, catégories, questions et activités récentes (« Relance automatique demandée selon la règle versionnée ») ;
- jusqu'à 886 mots latins par page en arabe (`/ar/franchise/regles`).

Dans l'éditeur de questionnaire, le champ « العربية » contient le texte français (« Diagnostic général »), et la simulation de service affiche « Libellé (AR) : Plateforme de marque… ».

Pourtant, l'écran Bibliothèque annonce « Couverture complète » et « Tous les éléments sont disponibles en français et en arabe ». La jauge juste en dessous indique **FR 0/42 et AR 0/42**.

**À faire** :
- traduire le seed de la bibliothèque ;
- interdire qu'un libellé AR soit identique au libellé FR, ou le signaler comme « traduction manquante » ;
- calculer « Couverture » depuis les données réelles et supprimer la phrase codée en dur.

### F-P0-4 — Codes techniques et énumérations brutes affichés
Codes relevés automatiquement :

| Code | Page(s) |
|---|---|
| `MATRICIA_GOLD_MASTER_BASELINE_V1_COMDRAFT` (tronqué, déborde du cadre en arabe) | Bibliothèque, Historique |
| `KPI_THRESHOLD`, `SLA`, `DEMO_QUALITY` | Qualité (×6 pages) |
| `SINGLE_CHOICE`, `LONG_TEXT`, « valeur JSON enregistrée » | Règles, Questionnaires, Aperçu |
| `FRANCHISE_VIEWER`, `FRANCHISE_OWNER` (à la place du nom ou du courriel de l'utilisateur) | Mon périmètre › Utilisateurs |
| `DRAFT`, `NORMAL`, `TERRAIN` (même en arabe) | Demandes |
| `SECTION_965F9160CCE30B58` (champ éditable « Code de section ») | Questionnaire |
| `DIAGNOSTIC COM`, `PROVIDER COM`, `RFQ COM-BRAND`, `RFQ COM-SEO`… (22 questionnaires) | Mes soumissions, Bibliothèque |
| Dossier nommé « COM-BRAND » | Demandes |

**À faire** :
- passer chaque énumération par un dictionnaire de libellés FR/AR (« Seuil d'indicateur », « Délai de service », « Lecteur », « Propriétaire », « Brouillon »…) ;
- donner aux questionnaires un titre lisible (« Demande de devis — Stratégie de marque ») ;
- masquer les codes de section, ou les générer sans les afficher.

### F-P0-5 — Lien « Renouvellements » cassé
`/fr/franchise/documents/renouvellements` ne charge pas : délai dépassé à 90 s, puis « indisponible momentanément » et 3 violations de contraste axe.
- La vue est déclarée dans `apps/web/modules/franchise/data/spaces/nested-views.ts:54,143` et liée par `screens/spaces/boards.tsx:1489`.
- Aucune route dédiée n'existe : c'est `app/[locale]/franchise/documents/[documentId]/page.tsx:15` qui reçoit `renouvellements`, refuse un non-UUID et appelle `notFound()`.

Le test `franchise-mockup-alignment.test.tsx:288` vérifie seulement que le lien est présent, pas qu'il fonctionne.

**À faire** : créer la route `documents/renouvellements` (ou un paramètre `?vue=`) et ajouter un test E2E qui l'ouvre.

### F-P0-6 — Données et libellés « démo » visibles en production
- « Réseau clients (démo) » apparaît dans le Score de contrôle de l'accueil.
- « Souss-Massa (démo) » s'affiche dans Mon périmètre et Gouvernance ; il vient des migrations `20261125120000_ensure_demo_franchise_persona_v1.sql:157` et `20261125213000_…:173`.
- Le plan correctif est nommé `DEMO_QUALITY`.
- Le hashtag pré-rempli dans Marketing est « #FranchiséDémoMatricia ».
- Les adresses e-mail des fournisseurs sont en `@….example.ma`.
- L'avatar « D » se lit comme « Démo ».

Ce point rejoint S1 et S2 des rapports du 2026-12-04 et du 2026-12-08 (le flag `MATRICIA_DEMO_PRODUCTION_ACCESS_ENABLED`).

**À faire** :
- garder ces jeux de données hors de la base de production ;
- n'afficher l'accès démo que sur un environnement de démonstration distinct.

### F-P0-7 — Finance de la franchise : vide et non actionnable
- L'accueil affiche « Finance de la franchise » avec « — » sur toutes les valeurs (base distribuable, part, période, droit d'entrée).
- La page `/fr/franchise/finance` affiche 0 relevé, 0 paiement et 0 droit d'entrée. Ses 5 onglets sont empilés verticalement dans une carte de 280 px et le tableau est tronqué (« …émis pour v »).
- La page n'est accessible que sous « Mon mandat » : aucune entrée « Finance » dans la navigation.

Ce point est cohérent avec G1 et G2 du rapport du 2026-12-08 : les commissions ne peuvent pas être encaissées et n'alimentent pas le P&L franchise. Le franchisé ne peut donc jamais voir sa part au titre de la règle V2.

**À faire** :
- corriger G1 et G2 ;
- ajouter « Finance » à la navigation ;
- afficher les parts selon la règle de commission en vigueur (cas A à F), avec l'explication de chaque ligne.

---

## P1 — Majeur

1. **Compteurs incohérents entre les blocs d'une même page.**
   - Accueil : « Questionnaires publiés 0/22 » mais « 20 service(s) actif(s) ». « Questions 0 » et « Règles 0 » à côté de « 42 brouillons ». Score 62 % mais un seul composant à 58 %. « Réseau 3 » mais « Clients invités 2 / Sous-traitants 1 / Inscrits 3 / En attente 0 ».
   - Bibliothèque : « 0 éléments publiés » mais « Version publiée v1.0 (lecture seule) », qui contient « 0 éléments inclus ».
   - Réseau : « 2 professionnel(s) dans votre réseau » alors que 3 lignes sont listées.
2. **Tableaux tronqués sans défilement visible** :
   - Réseau : colonne « Disponi… » ;
   - Demandes : colonne « Étap… », badges « DR », « Co », « Ent » ;
   - Qualité : colonne « Proc… », valeurs « Trai… » ;
   - Relances : tableau de 290 px dans une page de 1 200 px, colonne « Éché… » et nombres coupés ;
   - Finance : « Objet lié » coupé.
3. **Filtres tronqués** : « Tous les servic », « Toutes les cap », « Toutes les zon », « Tous les statut » (deux fois), « Rechercher un pı », « Catégories de cette biblioth ». Six listes déroulantes côte à côte, plus un bouton « Filtrer » séparé.
4. **Éditeur de règles inutilisable pour un non-technicien** (`/fr/franchise/regles`) :
   - champs libres « Code de la règle », « Question évaluée », « Cible de l'action », « Priorité 100 » ;
   - « Soumettre à Matricia » est actif alors que la bibliothèque compte 0 règle ;
   - les titres « Nouvelle règle » et « Créer une règle » sont doublés ;
   - la simulation liste toutes les questions avec « Les choix utilisent leur valeur JSON enregistrée ».

   La page fait 13 866 px. Il faut un assistant « Si la réponse à [question choisie dans une liste] est [valeur], alors [action] ».
5. **Pages démesurées** : `/questionnaires` fait 19 400 px, `/regles` 13 866 px et l'éditeur de questionnaire 9 814 px. Les boutons « Monter », « Descendre » et « Retirer de cette version » sont répétés sur chaque question. Il manque une pagination, un repli par section et un glisser-déposer.
6. **Surcharge d'onglets** : Qualité empile 3 onglets, 7 sous-onglets (Éléments à examiner, Anomalies, Recommandations, Opportunités, Définitions, Risques, Incidents) et 9 routes, presque toutes vides. Il suffit de regrouper en « À traiter » et « Historique ».
7. **Architecture de navigation peu lisible** :
   - « Mon mandat » ouvre une page titrée « Mon périmètre », qui contient aussi Gouvernance, Documents et Finance ;
   - « Mes soumissions » correspond à `/validations` ;
   - « Relances » est un onglet de « Demandes » mais a son propre H1 « Relances et pipeline » ;
   - « Qualité et performance » n'est surligné ni en desktop ni dans la barre mobile.
8. **Hiérarchie des boutons** :
   - le rouge sert à la fois aux alertes urgentes, aux actions principales, aux badges « Actif » et aux boutons secondaires (« Voir tout », « Tout développer ») ;
   - un bleu primaire concurrent apparaît sur « Préparer une nouvelle version » et sur les onglets actifs de Mes soumissions et des fournisseurs ;
   - l'accueil enchaîne 3 boutons rouges pleins dans « À faire maintenant », puis 3 autres dans la bibliothèque.
9. **Doublons d'actions** :
   - « Inviter un professionnel » apparaît 2 fois sur la page Réseau, plus « Inviter un client » ;
   - Mes soumissions a un champ de recherche et un bouton qui reprend le même placeholder (« Rechercher un service, une question, une règle… ») ;
   - Messagerie a « Ouvrir l'échange » (désactivé) et « Nouvel échange » ;
   - le lien « Comment faire ? » est répété 8 fois sur l'accueil.
10. **Libellés trompeurs** :
    - « Corriger le brouillon » pour un brouillon jamais revu ;
    - « Simulation du service » qui n'est qu'un aperçu en lecture seule (et sans H1) ;
    - « Couverture complète » à 0/42 ;
    - « Créer un service » annonce « informations générales puis catégorie », alors que l'étape 1 est la catégorie ;
    - l'erreur « Catégorie » s'affiche en rouge avant toute saisie, sans message.
11. **Bloc « Objectif / Où vous en êtes »** répété sur toutes les pages. Il consomme 80 à 170 px au-dessus du contenu (à 360 px, le premier contenu utile est sous la ligne de flottaison) et reformule souvent le H1. Le supprimer ou le fusionner dans le sous-titre.
12. **Messagerie** :
    - le sélecteur « Dossier et destinataire » n'a ni bordure ni valeur et semble vide ;
    - 0 conversation, alors que Qualité renvoie à « Poursuivre l'instruction dans la messagerie » ;
    - le texte de fond en filigrane « DES PARTENARIATS POUR DEMAIN » se superpose au contenu.
13. **Titre d'onglet du navigateur** : les 90 pages s'appellent « Matricia ». Aucun `generateMetadata` n'existe sous `app/[locale]/franchise`. C'est gênant pour l'accessibilité (lecteurs d'écran, historique) et pour un usage en plusieurs onglets.
14. **Accessibilité** :
    - 2 champs sans libellé, de gravité critique (`/bibliotheque/categories`) ;
    - Marketing : les groupes « Claim public facultatif » et « Certification facultative » contiennent 4 et 3 champs sans libellé visible ;
    - 14 cibles tactiles de moins de 24 px dans les relances (cases à cocher), en mobile et en arabe ;
    - 4 pages sans H1 (simulation et validation des services).
15. **Performance perçue** :
    - temps moyen de chargement complet de 7,6 s par page (5 à 10 s) ;
    - l'accueil affiche d'abord des squelettes vides ;
    - à 7 s de moyenne, chaque changement d'onglet paraît lent. Il faut mettre en cache les compteurs et charger les blocs secondaires en streaming.
16. **Mobile 360 px** :
    - pas de débordement ;
    - l'en-tête et le sélecteur de bibliothèque prennent environ 120 px ;
    - les libellés de la barre du bas sont tronqués (« Ma biblioth… », « Réseau de … ») ;
    - la typographie des KPI varie : dans Relances, le titre est en gros et le nombre en petit, l'inverse des autres pages.

## P2 — Finition

1. Espaces manquants :
   - « création42 éléments », « fidélisation3 », « brandingBrouillon », « brandingv1 · », « Atlas Logistique SoukVérifiée » ;
   - en arabe : « 42 عنصراً » collé au texte latin, faute d'isolement bidirectionnel (`<bdi>`).
2. Pluriels « (s) » partout : « 1 alerte(s) critique(s) », « 42 brouillon(s) », « 2 relance(s) », « 3 demande(s) ». Utiliser `Intl.PluralRules`.
3. Dates ISO brutes : « 2026-08 », « 2026-08-01 – 2026-08-31 », « échéance 2026-12-31 », « 2026-11-22 », « Relation depuis 2026-09-18 », « Proposé · 2026-10-21 ». Les formater (« août 2026 », « 31 déc. 2026 »).
4. Les champs date et heure des relances s'affichent en `mm/dd/yyyy` et `08:00 PM` selon la langue du navigateur. Préférer un sélecteur localisé FR/AR.
5. Le fond blanc de la sidebar s'arrête à 900 px : sur les pages longues, le bas de la colonne est gris.
6. Deux typographies de titres : un serif condensé pour les H1 et H2 de carte, un sans-serif ailleurs. Les titres de carte en serif gras de petite taille se lisent mal (lié à D1 du rapport du 2026-12-04).
7. Badges : « Actif » est rouge et « Ouvert » bleu ou rouge selon la ligne ; le badge « Vérifiée » est étiré sur toute la largeur.
8. Carte « Périmètre » : une forme décorative sert de carte géographique alors qu'elle n'en est pas une. Remplacer par la liste des villes ou communes, ou par une vraie carte.
9. Le slogan de la sidebar « Ensemble, des parcours d'exception demain. » est grammaticalement bancal.
10. Activité récente : 3 lignes identiques (« Coopérative Argane Tassila — Relance automatique… — 2026-11-22 »). Les regrouper : « 3 relances automatiques ».
11. Dans la liste des professionnels, « Services déclarés » est représenté par des pastilles vides.
12. Dans la bibliothèque, le champ couleur du kit de marque est une barre pleine largeur ; une pastille avec la valeur hexadécimale suffit.
13. L'en-tête de la sous-page Simulation de service n'a ni titre ni bouton retour.
14. Le libellé « Prestataire · Communication, marketing et création » sert de nom de fournisseur générique.

---

## Plan de correction recommandé

| Lot | Contenu | Effort estimé |
|---|---|---|
| 1 | F-P0-1, F-P0-2, F-P0-5 : masquer le paramétrage worker, statut fournisseur unique, route Renouvellements, test E2E | 2–3 j |
| 2 | F-P0-4, P2-2, P2-3 : dictionnaire d'énumérations FR/AR, pluriels, dates localisées | 2 j |
| 3 | F-P0-3 : traduction AR du seed de la bibliothèque, contrôle « AR ≠ FR », couverture calculée | 3–5 j (traduction comprise) |
| 4 | F-P0-6, F-P0-7 : séparation démo/prod, Finance dans la navigation, G1 et G2 du rapport du 2026-12-08 | 3–4 j |
| 5 | P1-1 à P1-12 : refonte UX (compteurs serveur uniques, tableaux responsives, assistant de règles, simplification Qualité et navigation) | 5–8 j |
| 6 | P1-13 à P1-16 et P2 : métadonnées, accessibilité, performance, finitions | 2–3 j |

## Annexes — mesures

- 90 pages crawlées (`/fr/franchise/**`) : 89 en 200 et 1 en délai dépassé (`/documents/renouvellements`) ; 0 erreur console ou JS ; 0 réponse 4xx/5xx ; 0 débordement horizontal.
- axe WCAG 2 A/AA : `label` (critique, ×2) sur `/bibliotheque/categories` ; `color-contrast` (grave, ×3) sur `/documents/renouvellements`.
- Passe 360 px FR et AR (14 pages) : 0 débordement ; 14 cibles de moins de 24 px dans les relances.
- Passe arabe : `dir=rtl` et `lang=ar` corrects partout. Mots latins par page : de 0 (Finance, Messages) à 886 (Règles).
- Lecture seule : aucune donnée n'a été modifiée pendant l'audit.
