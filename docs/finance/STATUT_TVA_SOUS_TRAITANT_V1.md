# Statut TVA du sous-traitant — V1

Base légale lue dans le texte officiel du CGI 2026 (DGI) : art. 89-I-12°, 90-2°, 91-II-3° et 117.
La règle d'exonération reste **en brouillon** tant que l'expert-comptable ne l'a pas validée.

## Ce que fait le système

1. Le sous-traitant déclare son statut (assujetti ou exonéré), avec une date d'effet et un document fiscal analysé.
2. La finance (double authentification, hors organisation déclarante) valide ou refuse. La décision est datée, motivée et immuable.
3. La résolution fiscale des devis applique le statut validé à la date de début proposée :
   - exonéré : catégorie `PROVIDER_SMALL_BUSINESS_EXEMPTION` (0 %, issue d'une règle fiscale versionnée) ;
   - assujetti ou sans statut validé : catégorie du service, comme avant ;
   - exonération échue : aucun devis tant qu'un nouveau statut n'est pas validé.
4. Un devis brouillon préparé sous un ancien régime ne peut plus être envoyé. Les devis déjà émis ne changent pas.

Seuil (500 000 DH), années consécutives (3), durée minimale de l'option (3 ans) et délai de prise d'effet de l'option (30 jours) sont portés par la règle versionnée, jamais écrits dans le code.

5. Pour une option, le sous-traitant indique la date de dépôt de sa demande au service des impôts : la prise d'effet ne peut pas précéder ce dépôt plus le délai de la règle.
6. La finance peut clore la dernière exonération validée (dernier jour exonéré, référence du contrôle, motif). La clôture n'est jamais rétroactive et ne se fait qu'une fois ; après elle, un nouveau statut doit être validé avant tout devis.
7. La finance propose une nouvelle version de la règle (seuil, durées, délai) depuis l'écran de validation. La version naît en brouillon.

Écrans : `/sous-traitant/statut-tva` (déclaration) et `/administration/statuts-tva` (validation, clôture, nouvelle version de la règle), en français et en arabe.

## Notifications

À la validation, au refus et à la clôture, le sous-traitant concerné est prévenu en français ou en arabe, avec un lien vers l'écran Statut TVA. Destinataires : ses membres actifs, à l'adresse confirmée, avec le rôle propriétaire, gestionnaire ou comptabilité. Catégorie `PROVIDER_BILLING` : dans l'application, et par courriel selon le consentement et les préférences. Le motif et la référence de validation ne figurent pas dans le message. Un rejeu de l'événement ne renvoie rien. Migration `20261228160000`, test `0468`.

## Ouverture en service

1. L'expert-comptable confirme les points ci-dessous.
2. La finance valide la règle `PROVIDER_SMALL_BUSINESS_EXEMPTION` dans Fiscalité Maroc.
3. Les sous-traitants concernés déclarent leur statut, la finance le valide.

Pour les notifications, déployer dans cet ordre : la migration `20261228160000`, puis le web, puis le worker.

Pour remplacer la règle en vigueur : proposer la nouvelle version sur l'écran Statuts TVA, puis, dans Fiscalité Maroc, retirer l'ancienne et approuver la nouvelle. La base interdit deux règles actives sur la même période ; entre le retrait et l'approbation, aucune nouvelle exonération ne peut être acceptée ni chiffrée.

## Limites connues

- Sans statut validé, le taux de la catégorie s'applique : la déclaration n'est pas obligatoire pour faire un devis.
- La date de dépôt de l'option est déclarée par le sous-traitant : la finance la contrôle sur le justificatif.
- Une clôture ne se corrige pas : le sous-traitant déclare un nouveau statut.
- Une clôture ne marque pas à elle seule le sous-traitant comme ancien assujetti. Après une clôture pour seuil dépassé, la finance doit attendre une déclaration d'assujettissement et refuser une nouvelle exonération : le contrôle automatique des trois années ne s'active qu'après un assujettissement déclaré et validé.
- La TVA sur la commission et les abonnements Matricia n'est pas touchée.

## À faire confirmer par l'expert-comptable

1. **Champ de l'exonération** : l'art. 91-II-3° vise-t-il aussi les professions de l'art. 89-I-12° (conseil, ingénieur, expert, comptable agréé, etc.) et les auto-entrepreneurs ?
2. **Chiffre d'affaires de référence** : le système prend l'année civile précédant la date d'effet. Est-ce la bonne année, et le montant s'entend-il hors taxe ?
3. **Franchissement du seuil** : à partir de quelle date l'assujettissement court-il ? L'art. 91 ne le précise pas.
4. **Option (art. 90-2°)** : délai de 30 jours après la demande et maintien d'au moins 3 ans.
5. **Retour à l'exonération** : 3 années consécutives au plus égales au seuil.
6. **Date d'appréciation** : le système retient la date de début proposée au devis. Faut-il la date du fait générateur (encaissement ou débit) ?
7. **Facture et justificatif** : mention d'exonération à porter, pièce à exiger, renouvellement annuel ou non, et effet sur la base de calcul de la commission.
8. **Retenue à la source (art. 117) — non codée** : selon le client et le prestataire, 75 % ou 100 % de la TVA d'une prestation peut devoir être retenue (attestation de régularité fiscale, seuils et exclusions, reversement le mois suivant), et un régime distinct vise les fournisseurs de biens d'équipement et de travaux. Qui retient quand le paiement passe par Matricia ?
