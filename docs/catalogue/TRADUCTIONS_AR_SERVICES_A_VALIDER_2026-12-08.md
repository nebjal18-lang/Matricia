# Noms arabes des 200 services du catalogue — à valider

Fichier : `TRADUCTIONS_AR_SERVICES_A_VALIDER_2026-12-08.csv` (UTF-8, s'ouvre dans Excel).

## Pourquoi

`docs/audit-20261102/approved-ar-content-required.json` exige un nom arabe **approuvé** pour chaque service. Aujourd'hui aucun des 200 services de `apps/web/modules/public/data/catalogue/services.json` n'en a : les pages arabes affichent le nom français.

## Ce que contient le fichier

- `nom_ar_propose` : proposition rédigée par Claude (arabe standard, termes administratifs marocains : الضريبة على الشركات، مسطرة، تدبير، الأجراء…). Ce n'est **pas** une traduction approuvée.
- `statut` : `A_VALIDER` pour toutes les lignes.
- Colonnes à remplir par le relecteur : `valide_par`, `date_validation`, `correction_ar` (laisser vide si la proposition convient).

## Étapes

1. Un relecteur arabophone (métier) relit chaque ligne, corrige dans `correction_ar` si besoin, et remplit `valide_par` et `date_validation`.
2. Une personne autorisée saisit les noms validés dans Administration › Préparation › « Noms arabes des services ». Cet écran refuse un texte non arabe et trace l'action.
3. La publication suit le circuit de version du catalogue (validation centrale). Aucune modification directe de la base.
