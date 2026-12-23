# Traduction arabe du catalogue métier V1

Source française : les CSV et `questions_all.jsonl` du dossier parent. Ce dossier ne contient que l'arabe, rangé par unité réelle de sens. Le catalogue est généré : une phrase française ne revient pas 200 fois ici.

| Fichier | Contenu |
|---|---|
| `hierarchy.json` | 10 bibliothèques (nom et description), 40 catégories et 80 sous-catégories (nom ; description générée par modèle) |
| `services.json` | 200 services : nom et unité de mesure (l'unité sert aussi aux questions de périmètre) |
| `service_types.json` | livrables et preuves standard des 38 types de service, modèle de description |
| `focus_terms.json` | 671 composantes métier insérées dans les questions `RFQ_FOCUS_1` à `RFQ_FOCUS_5` |
| `question_templates.json` | 104 modèles de questions (libellé et aide) avec `{SERVICE}`, `{FOCUS}`, `{SCOPE}`, `{LIBRARY}` |
| `sections.json` | 83 sections de questionnaire |

`scripts/catalog-import/arabic.ts` reconstruit l'arabe de chaque élément et de chacune des 6 000 questions ; son test vérifie que tout est résolu, sans modèle restant et avec de l'arabe partout.

**Statut : traduction initiale à relire.** Chaque version importée garde `translation_review_status` en attente. Un relecteur arabophone l'atteste (`attest_catalog_ar_translation`, double authentification, personne différente de l'auteur) avant publication.

## Base de données

`scripts/catalog-import/arabic-migration.ts` produit `supabase/migrations/20261222170000_catalog_baseline_arabic_translations_v1.sql`, qui remplit `private.catalog_baseline_translations_ar`. Le test vérifie que la migration correspond toujours à ces fichiers. La migration `20261222170100_catalog_baseline_arabic_import_v1.sql` a deux effets :

- `commit_catalog_import` écrit l'arabe et des titres de questionnaire lisibles ;
- les brouillons déjà importés sont complétés, uniquement là où le champ arabe contient encore la copie française.

Les versions publiées ne changent pas : elles reçoivent l'arabe par une nouvelle version, relue puis attestée.

Une correction de traduction après le déploiement de ces migrations passe par une nouvelle migration (`insert … on conflict do update`), pas par une réécriture de la migration existante.
