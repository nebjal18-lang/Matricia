# Lot 07 — état local de validation (2 décembre 2026)

## Point V08, ticket nº 24

Existant : le candidat `cee82b6a` porte des modifications locales non committées. Le validateur de release refuse 74 conditions : 71 visas d'exigence, preuve runtime des interactions, arbre figé et manifeste de livraison. Le registre ne prétend pas que ce candidat est prêt pour la production.

Validation exécutée sous Node 22.23.5 avec une URL HTTPS et une clé publique fictives : [`pnpm verify`](../../work/verification-20261202-node22.log) **PASS** (lint, TypeScript, tests unitaires, intégration, outillage, phase 00, build). La suite web compte 4 465 tests réussis et un test Storage local optionnel ignoré dans cette commande ; ce dernier a été exécuté séparément sur le Storage Supabase local et a réussi 1/1, avec nettoyage des chemins créés. Ces résultats ne prouvent pas le staging.

Rejeu sur une base PostgreSQL neuve et isolée : [reçu SQL](../../work/isolated-replay/4114c354-e548-48dc-9c86-4aceef667261/summary.json), **634 migrations, 403 fichiers SQL, 9 820 assertions réussies**, nettoyage du conteneur confirmé. Le test `0043_p07_rfq_matching_foundation.test.sql` passe 44/44 et `0416_demo_franchise_contract_label_guard.test.sql` passe 7/7. [Reçu de concurrence](../../work/isolated-replay/32a3d6c6-5d5d-4db1-ac4e-b1e09bf0dcbf/summary.json) : quatre scénarios réussis (`outbox_claim`, `journal_idempotency`, `credit_idempotency`, `audit_chain`) sur une seconde base neuve, puis nettoyage confirmé. Ces reçus sont locaux et ignorés par Git ; les recopier dans le circuit de preuves du candidat figé sera nécessaire.

La copie fidèle de la base locale existante a échoué avant les tests : deux lignes de `private.delivery_proof_scan_retry_history` n'ont pas de parent dans `public.delivery_proofs`. La base source n'a pas été modifiée ; le clone a été supprimé. Ce défaut de données doit être qualifié séparément avant une restauration de cette base. Aucune suppression de ligne ni migration de base partagée ou de production n'a été effectuée.

Statut : **EN COURS**. Le candidat reste non figé, les 26 scénarios métier en staging et les essais PayPal/CMI signés restent ouverts, ainsi que les contrôles externes et visas indépendants. Les tests locaux ne confèrent aucun visa de production.
