# Audit UX de toutes les pages — 4 décembre 2026

Candidat : `1701b870` (modifications locales en cours). Inventaire : **224 routes**, 8160 combinaisons route × rôle × langue × largeur × état.

| Contrôle de l’état nominal | Passé | Échoué | Non testé |
| --- | ---: | ---: | ---: |
| Rendu | 382 | 0 | 1250 |
| Accessibilité automatisée | 375 | 7 | 1250 |
| Compréhension humaine | 0 | 0 | 1632 |
| Résultat de l’action principale | 0 | 0 | 1632 |

Les états vide, chargement, erreur et accès refusé restent **non testés** tant qu’un scénario dédié ne les a pas réellement provoqués. Un rendu et un contrôle axe réussis ne valident pas la compréhension ou le comportement d’un bouton.

Rapports locaux utilisés : `.tmp/visual-route-matrix/b30aba8f-ec93-49da-aca1-3df812f57647`, `.tmp/visual-route-matrix/ad2d5661-50f1-4a4b-97c7-0a854d16af8a`, `.tmp/visual-route-matrix/6d7e15fa-53a7-48cc-adc0-c43f15889588`.

Échecs automatiques : `fr/client/finances` (client, 360 px : accessibility) ; `fr/client/finances` (client, 768 px : accessibility) ; `fr/client/finances` (client, 1440 px : accessibility) ; `ar/client/finances` (client, 768 px : accessibility) ; `ar/client/finances` (client, 1440 px : accessibility) ; `fr/securite/compte` (client, 360 px : accessibility) ; `ar/securite/compte` (client, 360 px : accessibility).

La matrice détaillée se trouve dans [UX_ALL_PAGES_2026-12-04.csv](./UX_ALL_PAGES_2026-12-04.csv). Aucun visa global de qualité ou de mise en production n’est déduit de ces chiffres.
