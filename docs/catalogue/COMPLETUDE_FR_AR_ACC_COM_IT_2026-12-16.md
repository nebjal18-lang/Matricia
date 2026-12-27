# Complétude FR et AR des bibliothèques ACC, COM et IT (plan 6.1)

Mesure du 2026-12-16, sources du dépôt uniquement. Reproductible :

```powershell
node scripts/catalogue-launch-coverage.mjs
node scripts/catalogue-launch-coverage.mjs --strict
```

Le script lit `catalogue/Matricia_Catalogue_Metier_V1`, `approved-ar.json` et le fichier de validation des noms arabes. Il n'affiche que des compteurs. Avec `--strict`, il sort en code 1 tant qu'un manque subsiste.

## Résultat

| Élément | ACC | COM | IT | Total |
|---|---|---|---|---|
| Services, nom, description, livrables et preuves en FR | 20 / 20 | 20 / 20 | 20 / 20 | 60 / 60 |
| Questions en FR, libellé et aide (diagnostic 70, qualification 30, cadrage devis 500) | 600 / 600 | 600 / 600 | 600 / 600 | 1 800 / 1 800 |
| Noms de services en arabe présents | 20 / 20 | 20 / 20 | 20 / 20 | 60 / 60 |
| Noms de services en arabe validés par une personne | 0 / 20 | 0 / 20 | 0 / 20 | 0 / 60 |
| Noms de sous-catégories en arabe | 8 / 8 | 8 / 8 | 7 / 8 | 23 / 24 |
| Questions avec texte arabe | 0 / 600 | 0 / 600 | 0 / 600 | 0 / 1 800 |

Le FR est complet sur ce que la source contient. L'AR est complet pour les noms de services et presque pour les sous-catégories. Il est absent pour les questions.

## Constats

- **Questions : aucun texte arabe dans la source.** Les fichiers de questions n'ont que des colonnes `label_fr` et `help_fr`. L'import de base (migration `20260911004200_catalog_baseline_import.sql`) recopie le français dans `label_ar`, `help_ar` et `name_ar`. En base, un utilisateur arabe voit donc le texte français dans une mise en page RTL, tant qu'aucune version arabe n'a été saisie par le constructeur de questions.
- **Noms de services en arabe : présents, pas validés.** Les 60 noms sont dans `approved-ar.json`, mais le fichier de validation `TRADUCTIONS_AR_SERVICES_A_VALIDER_2026-12-08.csv` ne contient aucun relecteur (`valide_par` vide pour les 200 lignes). Seuls 15 des 60 noms sont identiques aux propositions de ce fichier : l'origine des 45 autres n'est pas tracée.
- **Sous-catégorie `IT-SUPPORT` sans nom arabe.** Aucun service public n'y est rattaché (`category-map.json`), donc aucun effet sur le site public. Proposition à valider : « الدعم والصيانة والتسيير المُفوَّض ».
- **Non mesuré par le script** : règles, textes d'anomalies, de risques et de recommandations (versionnés en base dans les définitions de politique de scoring, avec `title_fr` et `title_ar`), checklists, rattachement d'un franchisé ou responsable par bibliothèque, parcours de bout en bout diagnostic, devis, mission, facture. Ces points restent à vérifier sur une base alimentée.

## Décision retenue pour le lancement

Lancer ACC, COM et IT avec **interface et noms de services en arabe, questionnaires en français pour les utilisateurs arabes**. Raisons : les utilisateurs cibles de ces trois métiers (comptabilité, communication, informatique) travaillent en français au Maroc ; les 1 800 questions et leurs aides ne peuvent pas passer en arabe sans relecteur arabophone métier ; une traduction automatique non relue dans un questionnaire qui alimente devis et contrats serait un risque plus grand que le texte français. Cette décision se renverse sans migration : une version arabe saisie plus tard remplace le texte recopié.

À faire avant d'annoncer « arabe complet » :

1. Un relecteur arabophone valide les 60 noms de services et complète `valide_par` et `date_validation` dans le fichier de validation.
2. Le texte français des questions s'affiche avec l'attribut de langue `fr` dans l'interface arabe (lecteurs d'écran). Non vérifié dans le code du questionnaire.
3. Traduction des 1 800 questions : brouillon, relecture par un arabophone métier, saisie par version du catalogue. Aucun chemin de saisie en lot de `label_ar` n'a été vérifié ; à étudier avant de planifier.
