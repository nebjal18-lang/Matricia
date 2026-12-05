# Journal de l'audit UX — 4 décembre 2026

La [matrice détaillée](./UX_ALL_PAGES_2026-12-04.csv) recense chaque route, rôle, langue, largeur (360, 768, 1440 px) et état (nominal, vide, chargement, erreur, accès refusé). Le statut global demeure non testé tant que la compréhension et l'action principale ne sont pas prouvées sur la vue correspondante.

## Lot 0 — inventaire et protocole

- Candidat de départ : `1701b870` sur `feat/ux-all-pages-audit`.
- Commande : `corepack pnpm --use-node-version=22.23.5 test:e2e:route-inventory`.
- Résultat : **224 routes**, dont **172 statiques** et **52 dynamiques**, sans doublon. Une correction du classement de l'entrée Admin donne 22 publiques, 16 partagées, 39 Client, 38 Sous-traitant, 36 Franchisé, 73 Admin.
- Matrice initiale : **8 250 combinaisons**. Elles commencent toutes « non testées » ; les contrôles automatisés n'accordent aucun visa de compréhension.
- Configuration locale : `test:e2e:local-config` → `CONFIGURATION_VERIFIED`, Docker local, sans création de fixture pendant ce précontrôle.

## Lot 1 — pages publiques, première passe

- Commande : `VISUAL_MATRIX_SPACES=public`, `VISUAL_MATRIX_PROJECT=chromium-mobile-360,chromium-tablet-768,chromium-desktop-1440`, `VISUAL_MATRIX_AXE=1`, puis `corepack pnpm --use-node-version=22.23.5 test:e2e:local-visual`.
- Résultat des rapports par route : **120/120 vues statiques** rendues en FR/AR aux trois largeurs, sans débordement ni écart automatique de page. Les deux routes dynamiques sont déclarées « ID requis » pour chacun des six passages.
- Le processus a néanmoins fini en **échec de harnais** : il comptait les deux routes dynamiques hors périmètre de la passe statique comme deux défauts par passage. Cette erreur de comptage a été corrigée.
- Les rapports et captures de cette passe sont dans `.tmp/visual-route-matrix/632e24cf-3151-4b70-8e6b-ff33bd6e69b5/`. La matrice marque le rendu nominal public « passé ». Elle laisse l'accessibilité « non testée » faute de marqueur de provenance axe par vue dans l'ancien rapport, même si axe était activé au lancement. La reprise ajoute ce marqueur.
- Inspection humaine ciblée des captures FR 360 px de l'accueil, du prédiagnostic et du parcours Entreprises : structure et prochaine action visibles. Cette inspection ne valide ni les autres pages ni le résultat des boutons.

## Lot 2 — reprise publique

- Même commande que le lot 1 ; exécution terminée avec **6/6 tests Playwright réussis, zéro ignoré**, fixtures locales neutralisées après le test.
- Les six rapports `public-{fr,ar}-{360,768,1440}.json` indiquent chacun 20 routes statiques rendues, 2 routes dynamiques réservées à la passe dédiée, **0 défaut automatique**, contrôle axe exécuté.
- Preuves : `.tmp/visual-route-matrix/b30aba8f-ec93-49da-aca1-3df812f57647/reports/` et ses captures. La matrice a été actualisée : 120 rendus nominaux et 120 contrôles axe passés ; aucune action ou compréhension n'est encore validée par ces chiffres.

## Lot 3 — routes publiques dynamiques

- Commande : `VISUAL_MATRIX_SPACES=public`, `VISUAL_MATRIX_WIDTHS=360,768,1440`, `VISUAL_MATRIX_AXE=1`, puis `corepack pnpm --use-node-version=22.23.5 test:e2e:local-dynamic`.
- Résultat : **2/2 modèles découverts à partir des données locales**, 12/12 vues FR/AR aux trois largeurs rendues, zéro défaut automatique ou axe, un test Playwright réussi, fixture locale neutralisée.
- Preuves : `.tmp/visual-route-matrix/ad2d5661-50f1-4a4b-97c7-0a854d16af8a/dynamic/reports/public.json` et ses captures. Matrice actualisée : 132 rendus nominaux et 132 contrôles axe passés. L'action du lien d'invitation et les actions du détail de service restent à tester.

## Lot 4 — préparation des espaces connectés

- Premier essai Partagé + Client interrompu après découverte d'une cascade de navigations dans le harnais : une redirection d'une route pouvait interrompre la suivante. Les rapports de `.tmp/visual-route-matrix/78c3b17a-4c1a-4dd1-a88b-005886d8af01/` ne constituent pas des défauts produit.
- Correction du harnais : un onglet neuf par route, reprise de la lecture après navigation et traitement explicite de l'alias `/administration`. L'entrée `/administration` est classée Admin, conformément à son comportement réel. Vérifications : inventaire 224/224 sans doublon ; tests de génération de matrice 2/2 passés.
- Relance Partagé + Client en cours. La matrice conserve les preuves des lots publics seulement tant que la relance n'est pas achevée.
- Défauts produit détectés dans les rapports provisoires FR/AR 360 px : tableau des membres non atteignable au clavier sur « Sécurité de mon compte » ; tableau financier non atteignable au clavier et contraste insuffisant sur « Mes finances ». Les deux conteneurs défilants ont reçu un accès clavier et une étiquette. Le contraste attend le sélecteur exact du rapport ciblé.
- Sur « Mes finances », trois boutons identiques « Ouvrir » menaient à l'abonnement, aux missions et aux crédits. Leurs libellés FR/AR décrivent désormais chaque destination. Une reprise ciblée devra prouver le résultat des liens.
- La passe complète a produit 11/12 rapports (le douzième a subi une erreur de flux Playwright à 1440 px). Les défauts automatiques concernent seulement les deux pages ci-dessus ; les autres vues capturées n'ont pas d'anomalie automatique. Les rapports sont dans `.tmp/visual-route-matrix/6d7e15fa-53a7-48cc-adc0-c43f15889588/reports/`. La matrice les intègre, avec **382 rendus nominaux passés, 7 combinaisons échouées** et toutes les combinaisons absentes non testées.
- Une reprise ciblée des deux routes, trois largeurs, FR/AR, avec trace des cibles axe et clic des trois liens financiers est en cours.

## Lot 5 — passe finale de tous les espaces (FR/AR, 360 et 1280 px)

- Audit statique avec sonde de liens (`VISUAL_MATRIX_LINK_PROBE=1`, run `9da048e9-427f-4551-b321-2d2c64b1fd63`) : 24 rapports, **692/692 routes rendues** (Admin, Client, Sous-traitant, Franchisé, Public, Partagé). Les 190 lignes `dynamic-id-required` sont couvertes par la passe dynamique.
- Audit dynamique (run `d8628977-347f-47b0-b270-00aca359b463`) : **208/208 vues dynamiques sans défaut**, suite P24-P26 verte (6 tests, zéro ignoré).
- Erreur de page ponctuelle sur `administration/operations` (AR 1280) : non reproduite à la relance ciblée sur les quatre vues. Le harnais enregistre désormais le message (`page-error:<message>`).
- Liens « Document source » des contrats : 16 liens répondent `409/SIGNATURE_DOCUMENT_SOURCE_REQUIRED`. Cause : les versions de contrat des fixtures locales ont un `content_hash` différent du hash recalculé par `private.signature_document_source_v1` (195/275 versions). C'est un défaut de données de démonstration, pas du code ; le contrôle d'intégrité fonctionne comme prévu. Correctif produit : une navigation reçoit désormais une page FR/AR (RTL en arabe) expliquant l'indisponibilité avec un lien de retour limité à la même origine ; les clients API gardent le JSON ; statuts 404 / 409 (source non canonique, archive incomplète) / 503.

### Corrections de cette passe

- Accueil client : le résumé missions/contrats échouait toujours (`contract_signatures` n'a pas de clé étrangère directe vers `contracts`) ; les signatures sont désormais comptées par une seconde lecture bornée.
- `franchise/performance` : la méthodologie s'affiche « v1 » au lieu de `FRANCHISE_SUPERVISION_V1` (expression régulière corrigée).
- Gouvernance franchise : les types de demande lus en SQL (`INITIAL_ACTIVATION`, révisions de mandat/territoire) sont traduits en FR/AR.
- `/ar/services` : les 200 descriptions publiques sont reconstruites en arabe à partir des noms arabes approuvés ; l'attribut `lang` suit la langue affichée.
- Centre de pilotage admin : les compteurs (dossiers, échéances, SLA, priorités, approbations) forment une rangée de filtres lisible au lieu d'une colonne isolée.
- Client « Demandes & devis » : le compteur « Aucune demande correspondante » isolé sous le bandeau est supprimé quand la liste est vide (l'état vide de la liste suffit).
- Client « Documents » : la recherche est présentée dans une carte avec champ, bouton et compteur cohérents ; « Réinitialiser » n'apparaît qu'après une recherche.
- Relances ciblées de chaque page corrigée : FR/AR, 360/1280 px, axe sans violation, aucun défaut.

### Portes

- `pnpm typecheck` : vert. `pnpm lint` : 0 erreur (2 avertissements préexistants dans `modules/provider/data/home/view-model.ts`).
- `pnpm test` : web 4 469 réussis, 1 ignoré ; worker 183 ; paquets verts. `node --test scripts/visual/*.test.mjs scripts/p05-e2e/*.test.mjs` : 33/33.

### Lot 6 — derniers points

- Liens « Document source » : nouvelle fonction `public.contract_signature_source_availability_v1(uuid[])` (migration `20261204120000_contract_signature_source_availability_v1.sql`, SECURITY DEFINER, au plus 200 identifiants, exécutable par `authenticated` seulement, réponse limitée aux contrats dont l'appelant est partie). La page « Contrats » ne propose le téléchargement que pour une version dont la source canonique existe ; sinon elle indique en FR/AR que le document source officiel est en cours d'établissement. Si la disponibilité ne peut pas être lue, les liens restent et l'API explique tout refus. Test SQL `supabase/tests/0420_contract_signature_source_availability.test.sql` : 6/6 (anon refusé ; partie : une ligne indisponible sans doublon ; identifiant inconnu ou nul : rien ; non-partie : rien).
- Les fixtures P24-P26 écrivent volontairement des contrats sans la chaîne « devis sélectionné → brouillon → politiques approuvées par une autre personne », pour tester les rôles : elles ne peuvent pas avoir de source canonique. Elles affichent désormais l'état « en cours d'établissement » au lieu d'un lien en échec.
- Centre de pilotage : file paginée par l'URL (`?page=`, 20 dossiers par page, fonctionne sans JavaScript), avec « Dossiers 1–20 sur 86 », « Page 1 sur 5 », Précédent/Suivant en FR/AR ; un filtre ramène à la page 1. Capture 1 280 px : 2 465 px de haut au lieu de 6 076.
- Relance ciblée `client/contrats` et `administration/command-center` (FR/AR, 360/1 280 px, axe, sonde de liens, actions ; run `a3be1fd7-6b38-41a4-8a46-32f75d98f8f3`) : 8/8 sans défaut, plus aucun lien cassé.
- Portes : typecheck vert, lint 0 erreur (2 avertissements préexistants), tests web 4 475 réussis (1 ignoré).
