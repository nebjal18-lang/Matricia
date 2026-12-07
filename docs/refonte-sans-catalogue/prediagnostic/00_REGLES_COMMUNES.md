# Prédiagnostic intelligent — règles communes du contenu

**Statut :** contenu proposé le 2026-12-06, à valider par Jalil-NEOXA. Méthode : `../PLAN_PREDIAGNOSTIC_INTELLIGENT.md`.

Ce dossier contient le contenu des 7 domaines client et du bilan général, couvrant les 10 bibliothèques et les 200 services du catalogue `Matricia_Catalogue_Metier_V1`. Une fois validé, il devient la version 1 des règles de prédiagnostic, stockée en base et modifiable depuis l'administration par nouvelle version.

| Fichier | Domaine client | Bibliothèques |
|---|---|---|
| `01_COMPTABILITE.md` | Comptabilité, impôts et trésorerie | ACC |
| `02_INFORMATIQUE.md` | Informatique, données et cybersécurité | IT |
| `03_CLIENTS.md` | Trouver et fidéliser des clients | SALES, COM |
| `04_CONTRATS_ASSURANCES.md` | Contrats, conformité et assurances | LEGAL, INS |
| `05_EQUIPE.md` | Équipe, recrutement et formation | HR |
| `06_OPERATIONS.md` | Achats, stocks, locaux et maintenance | LOG, BTP |
| `07_QUALITE.md` | Qualité, sécurité au travail et certifications | QHSE |
| `08_BILAN_GENERAL.md` | Je ne sais pas, faites un bilan général | toutes |

## 1. Types de questions

| Préfixe | Type | Rôle |
|---|---|---|
| `A` | Aiguillage | Domaines à deux bibliothèques : choisit la bibliothèque de départ (les deux restent possibles). |
| `S` | Situation | Question principale d'une catégorie. |
| `R` | Relance « Aucune » | Posée quand le client répond « Aucune de ces situations » à la question `S` correspondante. Couvre les services non proposés par `S`. |
| `C` | Constat « Je ne sais pas » | Posée quand le client répond « Je ne sais pas » à la question `S` correspondante. Faits simples à vérifier. |
| `P` | Approfondissement | Départage des services proches quand ils sont à égalité en tête. |

Les questions `R`, `C` et `P` ne sont jamais posées d'office : elles dépendent d'une réponse.

## 2. Réponses communes

Chaque question `S` et `A` se termine par deux réponses fixes, non répétées dans les fichiers :

| FR | AR | Effet |
|---|---|---|
| Aucune de ces situations | لا تنطبق عليّ أي من هذه الحالات | Indice −1 pour les services des réponses affichées ; question `R` de la même catégorie. |
| Je ne sais pas | لا أعرف | Aucun indice ; question `C` de la même catégorie. |

Les questions `R`, `C` et `P` se terminent par :

| FR | AR | Effet |
|---|---|---|
| Aucune de ces situations | لا تنطبق عليّ أي من هذه الحالات | `R` et `C` : la catégorie est close sans besoin. `P` : les services départagés restent à égalité. |
| Je ne sais pas | لا أعرف | Sujet classé « À vérifier avec un professionnel ». |

Une seule relance par question. Jamais de boucle.

## 3. Échelle des indices

| Notation | Sens |
|---|---|
| `+3` | Indice fort : cette situation décrit directement le besoin. |
| `+2` | Indice net. |
| `+1` | Indice faible ou indirect. |
| `−2` | Contre-indice : la situation montre que ce besoin est couvert. |
| `⚡` | Signal d'urgence (échéance, contrôle, sanction, sinistre, conflit). |

## 4. Contexte : secteur et taille

**Secteur** (remplace la liste actuelle de 5 choix) :

| Code | FR | AR |
|---|---|---|
| `IND` | Industrie et production | الصناعة والإنتاج |
| `COMM` | Commerce et distribution | التجارة والتوزيع |
| `SERV` | Services et conseil | الخدمات والاستشارة |
| `BTPI` | BTP, immobilier et aménagement | البناء والعقار والتهيئة |
| `HORECA` | Hôtellerie, restauration et tourisme | الفندقة والمطاعم والسياحة |
| `AGRO` | Agriculture et agroalimentaire | الفلاحة والصناعات الغذائية |
| `TRANS` | Transport et logistique | النقل واللوجستيك |
| `SANTE` | Santé et action sociale | الصحة والعمل الاجتماعي |
| `AUTRE` | Autre activité | نشاط آخر |

**Taille :** `SOLO` Je travaille seul(e) · `TPE` 1 à 9 · `PE` 10 à 49 · `ME` 50 ou plus.

Les colonnes « Visible » des fichiers indiquent quand une question est masquée. Les tableaux « Score de départ » indiquent les services renforcés par le contexte (`+1`) ou exclus (`exclu`).

## 5. Arrêt et résultat (valeurs initiales, administrables)

- **Besoin net :** une situation le désigne directement (`+3`) et son score reste d'au moins 3 points, ou il atteint **6 points**. Beaucoup de services ne sont désignés que par une seule situation : un seuil fixe ne suffit pas.
- **Besoin probable :** 2 points ou plus, sans être « net ».
- **À vérifier :** sujet issu d'un « Je ne sais pas » non levé.
- Arrêt quand le premier besoin est « net » et devance le deuxième d'au moins **2 points**, après au moins **5 questions** ; ou quand plus aucune question n'est possible ; ou après **12 questions**.
- Résultat : 1 à 3 besoins. Un besoin avec `⚡` passe devant les autres.
- **Cause racine :** quand deux services détectés sont liés par une règle de cause racine, la cause est affichée en premier et l'autre devient « besoin lié ».

## 6. Langage

- Les situations décrivent ce que vit le client, jamais un nom de service ni un terme d'expert.
- Pas de sigle sans explication (TVA, CNSS et ISO sont admis : ils sont connus des entreprises marocaines).
- Arabe standard moderne, vouvoiement pluriel (صيغة الجمع), termes administratifs marocains usuels.
