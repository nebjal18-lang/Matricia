# Audit UX de toutes les pages — 4 décembre 2026

Candidat : `12ec1a95` (modifications locales en cours). Inventaire : **225 routes**, 8190 combinaisons route × rôle × langue × largeur × état.

| Contrôle de l’état nominal | Passé | Échoué | Non testé |
| --- | ---: | ---: | ---: |
| Rendu | 448 | 2 | 1188 |
| Accessibilité automatisée | 0 | 0 | 1638 |
| Compréhension humaine | 0 | 0 | 1638 |
| Résultat de l’action principale | 0 | 0 | 1638 |

Les états vide, chargement, erreur et accès refusé restent **non testés** tant qu’un scénario dédié ne les a pas réellement provoqués. Un rendu et un contrôle axe réussis ne valident pas la compréhension ou le comportement d’un bouton.

Rapports locaux utilisés : `.tmp/visual-route-matrix/9da048e9-427f-4551-b321-2d2c64b1fd63`, `.tmp/visual-route-matrix/d8628977-347f-47b0-b270-00aca359b463`.

Échecs automatiques : `fr/client/contrats` (client, 360 px : broken-link:409/SIGNATURE_DOCUMENT_SOURCE_REQUIRED:/api/signatures/contracts/c3d99a9a-41a1-4f22-9fbd-b19df43e377d/documents?locale=fr&contractVersionId=d13f0e98-89e3-468f-849b-09047ba8293b; broken-link:409/SIGNATURE_DOCUMENT_SOURCE_REQUIRED:/api/signatures/contracts/c3d99a9a-41a1-4f22-9fbd-b19df43e377d/documents?locale=ar&contractVersionId=d13f0e98-89e3-468f-849b-09047ba8293b; broken-link:409/SIGNATURE_DOCUMENT_SOURCE_REQUIRED:/api/signatures/contracts/deaee1bd-cd72-4359-b735-5dcd2a2fe1ac/documents?locale=fr&contractVersionId=ed46ab71-5699-415d-b247-737c69f6d0ba; broken-link:409/SIGNATURE_DOCUMENT_SOURCE_REQUIRED:/api/signatures/contracts/deaee1bd-cd72-4359-b735-5dcd2a2fe1ac/documents?locale=ar&contractVersionId=ed46ab71-5699-415d-b247-737c69f6d0ba) ; `ar/client/contrats` (client, 360 px : broken-link:409/SIGNATURE_DOCUMENT_SOURCE_REQUIRED:/api/signatures/contracts/c3d99a9a-41a1-4f22-9fbd-b19df43e377d/documents?locale=fr&contractVersionId=d13f0e98-89e3-468f-849b-09047ba8293b; broken-link:409/SIGNATURE_DOCUMENT_SOURCE_REQUIRED:/api/signatures/contracts/c3d99a9a-41a1-4f22-9fbd-b19df43e377d/documents?locale=ar&contractVersionId=d13f0e98-89e3-468f-849b-09047ba8293b; broken-link:409/SIGNATURE_DOCUMENT_SOURCE_REQUIRED:/api/signatures/contracts/deaee1bd-cd72-4359-b735-5dcd2a2fe1ac/documents?locale=fr&contractVersionId=ed46ab71-5699-415d-b247-737c69f6d0ba; broken-link:409/SIGNATURE_DOCUMENT_SOURCE_REQUIRED:/api/signatures/contracts/deaee1bd-cd72-4359-b735-5dcd2a2fe1ac/documents?locale=ar&contractVersionId=ed46ab71-5699-415d-b247-737c69f6d0ba).

La matrice détaillée se trouve dans [UX_ALL_PAGES_2026-12-04.csv](./UX_ALL_PAGES_2026-12-04.csv). Aucun visa global de qualité ou de mise en production n’est déduit de ces chiffres.
