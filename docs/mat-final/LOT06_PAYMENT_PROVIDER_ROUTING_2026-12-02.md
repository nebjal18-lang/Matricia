# Lot 06 — routage du prestataire de paiement (2 décembre 2026)

## Point M24, ticket nº 28

Existant : les intentions d'abonnement et de packs, ainsi que les webhooks, acceptaient le choix explicite PayPal ou CMI. Les routes réservées à PayPal pour la capture et la revue native, et les consommateurs de remboursement PayPal, utilisaient encore `PAYMENT_PROVIDER` comme prestataire par défaut. Si CMI devenait ce défaut, ces opérations PayPal renvoyaient une indisponibilité malgré une configuration PayPal autorisée.

Correction : ces cinq chemins demandent explicitement `PAYPAL` à `getPaymentRuntimeConfig`. Le contrôle de la liste autorisée et les vérifications serveur de l'intention restent appliqués. Aucun prix, paiement ni état de base n'a été modifié pendant ce lot.

Validation locale : Node 22.23.5, 5 fichiers Vitest / 51 tests réussis, `apps/web` TypeScript et lint ciblé réussis, `git diff --check` réussi. Les tests vérifient que les routes de capture, la revue native et les consommateurs de remboursement choisissent PayPal même si un autre prestataire est le défaut. `pnpm verify` et le build web synthétique sous Node 22 ont ensuite réussi avec une URL et une clé publique de test. Un test Storage optionnel a été exécuté séparément avec les clés locales, sans afficher celles-ci. Le candidat figé reste à valider.

Statut : **EN COURS**. Aucun reçu sandbox PayPal/CMI, webhook signé réel, remboursement CMI, contrôle inter-tenant de bout en bout ni preuve staging liée au commit final n'a été établi ici. Aucun visa de production.
