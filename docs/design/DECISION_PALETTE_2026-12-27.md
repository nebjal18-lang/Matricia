# Décision de palette — 27 décembre 2026

Le demandeur du projet a constaté que l’application était loin des maquettes, puis a délégué le choix de la solution. La palette retenue est celle des maquettes : violet et corail.

## Écart assumé

Le Gold Master V4 (§9.1) décrit une palette bleu nuit et or. Les maquettes de `docs/design/*-mockups` montrent une palette violette et corail. Les deux sources se contredisent ; cette décision donne la priorité aux maquettes pour les couleurs seulement. Toutes les autres règles du Gold Master restent en vigueur.

## Règles

| Usage | Jeton |
|---|---|
| Titres et texte | `--mat-navy` |
| Navigation active, liens, sélection, action secondaire | `--mat-violet`, `--mat-violet-strong` |
| Action principale des espaces connectés | `--mat-coral-ink` |
| Action principale des pages publiques | `--mat-violet` |
| Fond de page, cartes, bordures | `--mat-canvas`, blanc, `--mat-border` |
| Titres en français | `--mat-font-display` (DM Serif Display, licence OFL dans `apps/web/public/fonts`) |

Le corail des boutons est plus foncé que celui des maquettes : le corail clair avec un texte blanc n’atteint pas le contraste AA de 4,5:1. Le corail clair reste réservé aux décors.

## Retour en arrière

Les couleurs sont centralisées dans `packages/ui/src/tokens.css` et `packages/ui/src/tokens.ts`. Revenir à la palette du Gold Master consiste à changer ces deux fichiers.
