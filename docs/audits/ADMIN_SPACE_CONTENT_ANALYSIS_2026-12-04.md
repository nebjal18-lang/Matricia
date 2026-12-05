# Espace administration — analyse du contenu, page par page (2026-12-04)

Source : texte réellement rendu et captures de l'audit local `9da048e9-427f-4551-b321-2d2c64b1fd63` (`.tmp/visual-route-matrix/…/reports/admin-{fr,ar}-{1280,360}.json`, `rows[].text`, `screenshots/admin-*`). 73 routes inventoriées, **55 pages statiques rendues** (les 18 autres sont des routes dynamiques `[id]`, couvertes par l'audit dynamique). Organisation de recette « Matricia Baseline Development » et données de recette P05/Lot2/GM25.

Critères : **objectif** (la page dit pourquoi elle existe), **contenu** (utile, exact, compréhensible par un responsable non technique), **structure** (titre, une phrase d'objectif, une action principale, puis contenu), **cohérence** (données, vocabulaire, design).
Barème : ✅ conforme · ⚠️ à reprendre · ❌ bloquant pour une version professionnelle.

**Verdict global (avant refonte)** : espace fonctionnellement complet et sûr (double validation, audit, séparation des rôles partout), mais **écrit pour ses concepteurs**. Sur 55 pages : **7 ✅** (Organisations, Clients, Utilisateurs, Revues des accès, Fiscalité Maroc, Finance du jour, Abandons des questionnaires), **26 ⚠️**, **22 ❌**. Les causes bloquantes sont transverses (bandeau « film » répété, jargon, codes bruts, données de test dans les sélecteurs, erreurs d'accès muettes) : elles se corrigent dans des composants communs plutôt que page par page.

Contrôles techniques de l'audit : 0 défaut bloquant en FR 1280 / FR 360 / AR 360 ; 1 défaut en AR 1280 (Opérations). `dir="rtl"` correct sur les 55 pages AR. Aucune page en erreur HTTP.

---

## 1. Constats transverses

### 1.1 Bandeau « film métier » répété ❌
- « Étape N/11 — … Pourquoi : … » + 4 à 5 liens d'étape sur **31 pages** ; texte identique d'une page à l'autre (7 pages catalogue répètent « Tant que le catalogue n'est pas publié, le commerce reste bloqué. »).
- « Hors film 1→11. Rôle de cette page : … Elle ne remplace aucune étape du parcours commercial. Retour au film métier » sur **12 pages** (Achats groupés, Contrôle des abus, Avantages ×3, Confidentialité, Incitations, Marketing, Opérations…).
- Gouvernance franchise et Prestataires empilent **deux** bandeaux (porte + `AdminProcessStrip` « ÉTAPE 2/11 Responsable… Prochaine action… » avec les 11 étapes listées).
- Cible : un seul panneau repliable, fermé par défaut, « Parcours · étape N sur 11 : … — afficher l'aide ».

### 1.2 Jargon interne ❌
| Page | Texte affiché | Cible |
|---|---|---|
| Candidatures, Gouvernance, Relances, Livres | « quatre yeux si exigé » ; « L'activation ACTIVE est faite par le candidat — pas un bouton admin « créer franchisé » » | double validation ; « le candidat active lui-même sa franchise » |
| Créer une organisation | « Validation à quatre yeux requise » | Double validation requise |
| Conformité clients | « décider VERIFIED / complément / refus » | Vérifié / complément / refus |
| Publications | « historique borné des releases », « retour arrière reproductible », « MFA (AAL2) » | publications ; retour à une version précédente ; authentification renforcée |
| Validation des règles | « graphe versionné », « moteur serveur déterministe » | règles du questionnaire, réponses fictives |
| Incitations | « exigent AAL2 », « checklists autoritatives », « Créer un snapshot » | authentification renforcée ; critères de référence ; instantané |
| Contrôle des abus | « Aucune liste vide artificielle en cas d'échec de chargement. » ; « RLS et contrôle des accès » ; « Paramètres avancés JSON » | phrase supprimée ; Isolation des données |
| Rapprochement des coûts | « L'absence de données ne vaut jamais zéro. » | phrase supprimée |
| Inventaire | « Inventaire ALL », « (périmètre ALL) » | Inventaire complet des données personnelles |
| Fusion | « passeport inutilisé » | fiche entreprise en double |
| Invitations réseau | « Pont réseau » | supprimé |
| Remboursements avantages | « contrepasse les revenus attribués » | annule les revenus attribués |
| Centre de pilotage | « SLA dépassé » | Délai dépassé |
| Signatures | `MATRICIA_DEV_MOCK`, « Environnement de la base : DEVELOPMENT » | libellés + « Détails techniques » |

### 1.3 Codes techniques affichés ❌
- Modèles de notifications : 18 entrées listées par code (`ACTIONS_1CCD3393E86A421C9165EDCEBB2B6CFD · v1/1`, `CLIENT_TRIAL_ENDING · v1/1`…), propositions « A_E2E_7826854A43CB_AR_D · v2 DEVELOPMENT », décisions « APPROVE ».
- Politiques contrats : « LOCAL_COMMISSION_6A3D…  v1 COMMISSION · MA · MAD », « Empreinte de la version : cc885420d624…6b24 », « 750 points de base sur le montant Client confirmé », « APPROVE ».
- Récompenses : « Règle BONUS_9343D121_AR · 1 ».
- Classification fiscale : « E2E_LOCAL_20240D8A9A8444F5_SERVICE », « LOT2_SVC_… ».
- Clonage : « DRAFT » en libellé ; Préparation : « ACC-AUDIT-PREP » en titre de ligne.

### 1.4 Données de test dans les sélecteurs et listes ❌
- Le filtre « N élément(s) de test / démo masqué(s). Afficher les données de démo » existe sur Organisations (1150), Clients (2), Conformité (760), Prestataires (85), Utilisateurs (1488).
- Il manque dans les sélecteurs : Packs crédits et Offres Box (« Lot2 Client 04E70DC4A915 · Archivée », « TEST local franchise CRM · Archivée » ×30+), Finance prestataires (« P05 E2E Capacity Provider 0ceb83d6-… », « P05 E2E rôles P24-P26 2b411e… »), Confidentialité (« Lot2 Client … », « TEST local franchise CRM » ×25), Inviter un utilisateur (« GM25 local 0508366b-… », « P05 E2E A … » ×20), Fusion (« P05 E2E A 565fe489-… · 5A472589DB4D480D »), Incitations (« P23 Provider linked », « P05 rôles P24-P26 694d4e… »), Classification fiscale, Clonage (« Diagnostic de recette · v1 · DRAFT » ×12), Avantages (« Consultation synthétique E2E_BENEFIT_… »).
- Les organisations **archivées** apparaissent dans les sélecteurs d'action alors qu'aucune action ne peut s'y appliquer.

### 1.5 Navigation à trois niveaux ⚠️
Menu latéral (7 rubriques dépliables : Accueil, Acteurs, Parcours, Catalogue, Finance, Pilotage, Paramètres) + bandeau d'étapes + onglets de rubrique + fil d'Ariane (« Admin / Acteurs / … »). Libellés de menu en anglais ou techniques : « Centre de commandement », « Marketing Autopilot », « Analytics », « Anti-abus ».

### 1.6 États d'erreur muets ❌
Publications : « Publications indisponibles. Vérifiez la bibliothèque, vos droits de revue et la MFA (AAL2) si exigée. » ; Revue des questionnaires : « Accès refusé ou file de revue indisponible. Vérifiez la MFA. » ; Revue éditoriale : « File indisponible ou accès refusé. Vérifiez la MFA et les droits de revue. » ; Validation : « Le moteur de règles est indisponible. Vérifiez… ». L'administrateur ne sait pas s'il s'agit d'un droit, d'une configuration ou d'une panne, et aucune action n'est proposée hormis « Réessayer ».

### 1.7 Formulaires experts ouverts par défaut ⚠️
Contrôle des abus (« Fenêtre en secondes », « Paramètres avancés JSON »), Signatures (« Identifiant de l'organisation éditrice »), Achats groupés (deux formulaires avant les listes), Configuration (formulaire de 14 champs en tête).

### 1.8 Liens collés ❌
Le texte rendu montre des liens sans séparation : « 2. Candidatures franchise3–4. Invitations réseau5. Conformité clients5. Qualification » (Acteurs), « Organisations inscritesÉtape 5 — conformitéÉtape 5 — qualification » (Invitations), « Étape précédente : jalonsRetour au film 1→11 ».

### 1.9 Slogan ⚠️
« Bâtir aujourd'hui des opportunités durables » (AR « نبني اليوم فرصاً مستدامة ») en tête du Centre de pilotage et du hub Acteurs.

### 1.10 Revue des captures FR/AR 360/1280
- **1280 FR** : en-têtes cohérents ; les bandeaux d'étape poussent le contenu utile sous la ligne de flottaison sur 31 pages ; tableaux larges lisibles.
- **360 FR** : menu replié correct ; les bandeaux d'étape occupent 1,5 à 2 écrans avant le contenu ; les listes de liens d'étape passent sur 3–4 lignes ; les sélecteurs de 30+ organisations de test sont inutilisables au doigt.
- **1280 AR / 360 AR** : `dir="rtl"` et alignements corrects ; les codes techniques latins (`CLIENT_TRIAL_ENDING`, `BONUS_…_AR`) cassent la lecture RTL ; « فيلم العمل » (film métier) n'a pas de sens pour un lecteur arabophone ; un défaut AR 1280 sur Opérations (bloc d'indicateurs).

---

## 2. Analyse page par page (55 pages)

Format : verdict avant refonte — texte réellement affiché — action. « [R] » = corrigé par la refonte de cette branche (section 5).

### Pilotage
1. **Centre de pilotage** (`/administration`, `/command-center`) — ⚠️ — « 81 dossiers · 10 À échéance aujourd'hui · 40 SLA dépassé » ; lignes « Demande de conseil client P05 E2E A be3379a7-981c-… File Exceptions opérationnelles » ; slogan. File de 81 lignes sans pagination ; colonne Type = « File » partout ; nom de dossier = uuid. [R] pagination 20/page, Type = nom de la file, nom d'organisation nettoyé, slogan et « SLA » retirés.
2. **Parcours & dossiers** — ⚠️ — « Film métier 1 → 11 Suivez l'ordre… 1. Préparer 2. Franchise … 11. Argent Autres chaînes ». Utile comme carte du parcours mais vocabulaire « film ». Garder comme page unique de référence du parcours.
3. **Opérations** — ⚠️ — « Organisations 1180 Documents 960 Missions 259 À surveiller 1209 » sans lien ni explication ; 20 liens de sous-pages listés en vrac ; « Client.Document.Upload.Finalized » brut ; 1 défaut AR 1280. Action : chaque KPI cliquable vers la liste filtrée, libellés d'événements.
4. **Contrôle des abus** — ❌ — « Aucune liste vide artificielle… », « Paramètres avancés JSON », « RLS et contrôle des accès ». [R] phrase retirée, formulaire replié, libellé isolation des données.
5. **Marketing assisté** — ⚠️ — « Marketing Autopilot », « Orchestration consentie », « LINKEDIN Active et autorisée ». Contenu sensible bien expliqué mais dense.
6. **Abandons des questionnaires** — ✅ — « Tendances agrégées… Aucune réponse, personne ou organisation n'est exposée ». Clair.

### Acteurs
7. **Acteurs & accès** (hub) — ❌ — « Film acteurs : franchise (2) → invitations réseau (3–4) → confirmation (5). Puis commerce via Parcours » ; « Ne créez pas une franchise ACTIVE ici » ; liens collés ; annuaire replié. [R] hub refait : phrase d'objectif, 4 cartes d'étapes numérotées avec description, annuaires visibles.
8. **Organisations** — ✅ — filtres, « 1150 élément(s) de test / démo masqué(s) », table claire. Réserve : « franchise_governance_signal_review » brut dans « À traiter ».
9. **Créer une organisation** — ⚠️ — « Elle n'écrit pas un dossier avant validation à quatre yeux » (répété 2 fois). [R] double validation.
10. **Clients** — ✅ — liste, filtre démo, actions claires.
11. **Conformité clients** — ⚠️ — « Étape 5 — décider VERIFIED / complément / refus ». Statut anglais. Porte d'étape [R].
12. **Prestataires** — ⚠️ — double bandeau (porte + « ÉTAPE 5/11 Responsable… ») ; « Certains détails sont indisponibles » honnête. [R] porte repliée.
13. **Candidatures franchise** — ⚠️ — « L'activation ACTIVE est faite par le candidat — pas un bouton admin « créer franchisé » » ; « VISIBLES 0 À TRAITER 0 » en majuscules ; « Page 1 — compteurs et filtres sur cette page ». [R] glossaire.
14. **Gouvernance franchise — validations** — ❌ — deux bandeaux + 11 étapes listées ; « INITIAL_ACTIVATION » en objet et en titre de demande. Action : libellé « Activation initiale ».
15. **Livres de franchise** — ⚠️ — « Le serveur vérifie les conditions financières, sans modifier les écritures ». Erreur de droit explicite (bien).
16. **Revue des règles de relance** — ⚠️ — « Ce moteur ne change jamais le pipeline ». Jargon « pipeline ».
17. **Invitations réseau** — ❌ — « Pont réseau », liens collés, en-têtes « FRANCHISE TYPE CONTACT ÉTAT ORG LIÉE », 30+ lignes « c***@crm.example.test Révoqué ». [R] texte d'objectif, liens d'action séparés, « Organisation liée ».
18. **Utilisateurs, rôles & invitations** — ✅ — « 1488 élément(s) de test / démo masqué(s) ».
19. **Revues des accès aux comptes** — ✅ — « Demandes en attente : 0 ».
20. **Inviter un utilisateur** — ❌ — sélecteur « GM25 local 0508366b-… », « P05 E2E A … » ×20. [R] filtre test/archivées.
21. **Fusion organisations** — ⚠️ — « passeport inutilisé », options « P05 E2E A 565fe489-… · 5A472589DB4D480D ». [R] glossaire + filtre.
22. **Revues de capacités** — ⚠️ — « Les droits effectifs suivent les rôles autorisés et les politiques de la base. Aucune demande visible. » : page quasi vide, phrase technique.

### Catalogue & règles
23. **Catalogue & règles** — ❌ — « Lot2 library » seule bibliothèque ; « Le constructeur ne peut pas charger ce contexte » ; 13 liens « Autres pages ».
24. **Calendrier des publications** — ⚠️ — bandeau étape 1 répété. [R]
25. **Publications et versions** — ❌ — « historique borné des releases » + erreur muette. [R] glossaire + erreur précise (authentification renforcée / rôle / configuration / panne) avec action.
26. **Revue centrale des questionnaires** — ❌ — « Accès refusé ou file de revue indisponible. Vérifiez la MFA. » Composant dans `modules/franchise/**` (non modifiable ici) : voir §6.
27. **Revue éditoriale centrale** — ❌ — « File indisponible ou accès refusé ». [R] erreur précise.
28. **Validation et simulation des règles** — ❌ — « graphe versionné… moteur serveur déterministe » + erreur muette. [R]
29. **Clonage** — ❌ — « Diagnostic de recette · v1 · DRAFT » ×12, « RFQ SALES-… ». [R] contenus de recette masqués.
30. **Préparation** — ⚠️ — « Noms arabes encore à reprendre : 246 » : vrai chantier de contenu ; codes `ACC-AUDIT-PREP` en titre de ligne.
31. **Configuration** — ⚠️ — formulaire de 14 champs ouvert d'emblée ; « Configurations actives · 0 / 5 » utile.
32. **Classification fiscale** — ❌ — « E2E_LOCAL_…_SERVICE », « LOT2_SVC_… ». [R] filtre contenus de recette.
33. **Fiscalité Maroc** — ✅ — « Quand la fiscalité change, mettez à jour le taux ici. Les anciennes factures gardent l'ancien taux. » Exemplaire. Réserve : ×10 lignes « Exemption de recette locale · Retirée ».
34. **Politiques contractuelles et commissions** — ❌ — codes, empreintes, « 750 points de base », « APPROVE ». [R] titre lisible, « Commission : 7,5 % du montant confirmé payé par le client », « Approuvée », codes en « Détails techniques ».

### Finance
35. **Finance du jour** — ✅ — « Encaissements du jour 0,00 MAD · Prestataires à payer 110,00 MAD ». Réserve : lignes « P05 E2E rôles P24-P26 694d4e… VISUAL-694d4e9d ».
36. **Packs de crédits** — ❌ — sélecteur « Lot2 Client … · Archivée », « TEST local franchise CRM · Archivée » ×30. [R]
37. **Atelier Box combo (Offres)** — ❌ — même sélecteur + bandeau étape 11. [R]
38. **Finances des prestataires** — ❌ — « P05 E2E Capacity Provider 0ceb83d6-… » ×N. [R]
39. **Rapprochement des coûts** — ⚠️ — « L'absence de données ne vaut jamais zéro. » [R]
40. **Récompenses du parrainage** — ❌ — « Règle BONUS_9343D121_AR · 1 ». [R] « Bonus de parrainage · version arabe · v1 ».
41. **Facturation clients** — ⚠️ — « Aucune source accessible… ou le droit de lecture est insuffisant » : deux causes confondues.
42. **Approbations métier** — ⚠️ — « avec second facteur et montants exacts » ; bandeau étape 11. [R]
43. **Incitations** — ❌ — « exigent AAL2 », « checklists autoritatives », « Créer un snapshot », sélecteur « P23 Provider linked ». [R]
44. **Achats groupés** — ⚠️ — même phrase répétée 3 fois (« Les identités et détails des organisations participantes ne sont pas exposés ») ; formulaires avant les listes ; « Un contexte entreprise (?organizationId=) est requis » (paramètre d'URL affiché).
45. **Avantages — exécution** — ❌ — « Consultation synthétique E2E_BENEFIT_… », « TEST CORRECTED_REPORT ». Données de test de la base locale : masquées en production par nature, non filtrées ici (voir §6).
46. **Avantages — règles** — ❌ — même constat.
47. **Avantages — remboursements** — ❌ — « contrepasse » + même constat.

### Conformité & données
48. **Confidentialité** — ⚠️ — sélecteur « TEST local franchise CRM » ×25 [R] ; trois liens d'action très longs.
49. **Effacement** — ⚠️ — texte juridique de 4 lignes en tête.
50. **Inventaire** — ❌ — « Inventaire ALL ». [R]
51. **Remise** — ⚠️ — « 1 » orphelin (pagination).
52. **Restrictions** — ⚠️ — paragraphe de 6 lignes sur les périmètres marketing.

### Plateforme
53. **Modèles de notifications** — ❌ — codes. [R] libellés FR/AR, code + événement en « Détails techniques », environnement et décision traduits.
54. **Signatures** — ❌ — `MATRICIA_DEV_MOCK`, « DEVELOPMENT », « DISABLED », empreintes, formulaire « Identifiant de l'organisation éditrice ». Avertissement légitime (simulation), mais à présenter en encart unique.
55. **Opérations** — voir 3.

---

## 3. Structure cible

- **Menu 7 rubriques** (existant, conservé) : Accueil/Pilotage · Acteurs · Parcours (commerce 6→10) · Catalogue & règles · Finance · Pilotage & conformité · Paramètres/plateforme. Les URL ne changent pas : aucune redirection nécessaire, aucune route cassée.
- **Gabarit de page** : fil d'Ariane, titre, une phrase d'objectif, action principale, puis contenu. L'aide « parcours » est un panneau repliable unique (`AdminJourneyHelp`).
- **Erreurs** : `AdminAccessIssue` — titre de cause (authentification renforcée / rôle manquant / configuration / indisponible) + action.
- **Sélecteurs** : `selectAdminOrganizations` — archivées et données de test exclues, l'élément sélectionné toujours conservé, `?fixtures=1` pour réafficher les données de test.

## 4. Règles de rédaction (glossaire imposé)

| Interdit | Employer |
|---|---|
| quatre yeux | double validation |
| ACTIVE / VERIFIED / DRAFT / RETIRED | Active / Vérifiée / Brouillon / Retirée |
| AAL2, MFA | authentification renforcée |
| snapshot | instantané |
| release, rollback | publication, retour à une version précédente |
| ledger, contrepasse | journal comptable, annulation |
| points de base | pourcentage (750 → 7,5 %) |
| film 1→11, film métier | parcours (étape N sur 11) |
| SLA | délai |
| APPROVE / REJECT | Approuvée / Refusée |
| codes `XXX_YYY` | libellé lisible ; code en « Détails techniques » |

Règles : dire ce que l'administrateur peut faire et ce qui va se passer ; pas de phrase d'auditeur (« aucune liste vide artificielle », « l'absence de données ne vaut jamais zéro ») : ces garanties restent dans le code.

## 5. Priorités et état

| # | Priorité | État |
|---|---|---|
| 1 | Filtre test/démo + archivées dans sélecteurs et listes | ✅ fait (crédits, offres, finance prestataires, confidentialité, invitation, fusion, incitations, classification fiscale, clonage, conformité, annuaires) |
| 2 | Libellés lisibles des codes | ✅ notifications, politiques, récompenses ; ⚠️ avantages : données de test seulement |
| 3 | Glossaire et jargon FR/AR | ✅ 44 remplacements dans 28 fichiers admin + bandeaux réécrits |
| 4 | Bandeau unique repliable ; hub Acteurs ; liens collés | ✅ 6 bandeaux → `AdminJourneyHelp` ; hub refait ; liens séparés (CSS + listes) |
| 5 | Erreurs d'accès précises avec action | ✅ Publications, Validation, Revue éditoriale ; ⚠️ Revue des questionnaires (composant franchise) |
| 6 | Centre de pilotage | ✅ pagination 20/page, Type utile, nom lisible, slogan retiré |
| 7 | Formulaires experts, menu, en-tête, couleurs | ⚠️ partiel : formulaire anti-abus replié, libellés de menu ; menu 7 rubriques déjà en place (aucune URL changée donc aucune redirection) ; autres formulaires et unification des couleurs : suite |

## 6. Hors périmètre de cette branche / dépendances

- `modules/franchise/screens/library/central-questionnaire-reviews.tsx` (erreur « Vérifiez la MFA ») appartient à la session franchise.
- `AdminProcessStrip` (`modules/shared/shell/`) : double bandeau Gouvernance/Prestataires — composant partagé non modifié.
- Avantages et récompenses : les libellés « E2E_BENEFIT_… » sont des données de la base locale de recette, pas des textes de l'interface.
- 246 noms arabes du catalogue à reprendre (chantier de contenu).
