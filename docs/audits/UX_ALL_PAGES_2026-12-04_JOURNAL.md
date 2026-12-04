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

## À poursuivre

Le dernier contrôle ciblé sur `securite/compte` et `client/finances` (FR/AR, 360/768/1440 px) a confirmé la correction d'accessibilité de « Sécurité de mon compte ». Il a encore échoué sur « Mes finances » : contraste du bouton rose, région défilante des documents commerciaux et résultat des trois liens non prouvé par le test. Ces points restent ouverts. Le travail a été arrêté à la demande du propriétaire ; aucun visa global ni déploiement n'est accordé.

1. Exécuter les espaces Partagé, Client, Sous-traitant, Franchisé et Admin, en FR/AR aux trois largeurs, puis mettre à jour la matrice après chaque lot.
2. Provoquer les états vide, chargement, erreur et accès refusé et vérifier les actions principales. Revoir chaque capture humaine avant tout statut « validé ».
