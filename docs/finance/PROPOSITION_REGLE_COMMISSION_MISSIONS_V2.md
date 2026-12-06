# Proposition — règle de commission sur les missions (V2)

**Statut :** adoptée par Jalil-NEOXA le 2026-12-06. Validation de Mme Asma-Matricia à recueillir (section 5). Les pourcentages sont modifiables depuis le tableau de bord admin (section 4.1).

## 1. Objet

Fixer comment le prix d'une mission payée par un client est réparti entre le sous-traitant qui réalise la mission, le franchisé qui a développé le réseau, Jalil-NEOXA et Mme Asma-Matricia.

Cette proposition remplace la partie « parts par franchise » de la règle V1 (bénéfice distribuable 50 % franchisé / 25 % Jalil-NEOXA / 25 % Mme Asma). Elle ne modifie pas le pot Core + droits d'entrée (section B de la V1).

## 2. Règle

### 2.1 Prix de la mission

| Part | Taux | Bénéficiaire |
|---|---|---|
| Rémunération du travail | 80 % du prix HT | Sous-traitant qui réalise la mission |
| Commission Matricia | 20 % du prix HT | Partagée selon 2.3 |

La TVA n'entre pas dans le partage.

### 2.2 Frais retirés avant partage

Les frais directement liés à la mission sont retirés de la commission avant tout partage : frais de paiement, remboursements et avoirs liés à la mission, et toute autre charge figurant dans une liste de frais versionnée.

**Commission nette = commission Matricia − frais versionnés.**

### 2.3 Partage de la commission nette

| Cas | Franchisé | Jalil-NEOXA | Mme Asma |
|---|---|---|---|
| A. Le franchisé a amené le client **et** le sous-traitant | 1/3 | 1/3 | 1/3 |
| B. Le franchisé a amené **un seul** des deux | 1/6 | 5/12 | 5/12 |
| C. Le franchisé réalise lui-même la mission (il touche aussi les 80 % de sous-traitant) | 1/6 | 5/12 | 5/12 |
| D. Le franchisé n'a amené ni le client ni le sous-traitant | 0 | 1/2 | 1/2 |
| E. Franchise IT (Hatim Ahmitech) | 1/2 (Hatim) | 1/2 | 0 |

« Amené » signifie que le client ou le sous-traitant est entré sur Matricia par une invitation réseau acceptée de ce franchisé. L'attribution est enregistrée à l'acceptation et ne change plus ensuite.

### 2.4 Cas F — le sous-traitant amène son propre client

Décidé par Jalil-NEOXA le 2026-12-06 (option « commission réduite »).

- Un sous-traitant peut inviter un client depuis son espace (« Inviter mon client »). L'attribution est figée à l'acceptation, comme pour les franchisés.
- Sur les missions entre ce sous-traitant et ce client, la commission Matricia est réduite à **10 %** du prix HT ; le sous-traitant garde **90 %**. Le taux de 10 % est administrable, comme les autres taux.
- La commission nette est partagée 1/2 Jalil-NEOXA / 1/2 Mme Asma. Si ce sous-traitant a lui-même été amené par un franchisé, celui-ci reçoit 1/6 de la commission nette, le reste étant partagé 5/12 / 5/12 (même logique que le cas B). Cette dernière règle est à confirmer.
- Si le client invité commande ensuite à un autre sous-traitant (par exemple dans un autre domaine), la commission normale de 20 % s'applique, et le sous-traitant qui a invité ce client reçoit une **prime d'apport de 1/6 de la commission nette** (décidé par Jalil-NEOXA le 2026-12-06, taux administrable). La prime est **unique par client** : elle est versée seulement sur la **première mission payée** de ce client auprès d'un autre sous-traitant ; les missions suivantes suivent le partage normal, sans prime. Le reste est partagé 5/12 Jalil-NEOXA / 5/12 Mme Asma. Si un franchisé a amené le sous-traitant qui réalise la mission, il reçoit aussi sa part de 1/6, et le reste est partagé 1/3 / 1/3.

  Exemple : mission de 10 000 MAD HT dans un autre domaine, 300 MAD de frais → sous-traitant réalisateur 8 000 MAD, commission nette 1 700 MAD → prime d'apport 283,33 MAD, Jalil-NEOXA 708,34 MAD, Mme Asma 708,33 MAD.

Exemple : mission de 10 000 MAD HT, 300 MAD de frais → sous-traitant 9 000 MAD, commission 1 000 MAD, commission nette 700 MAD → 350 MAD Jalil-NEOXA, 350 MAD Mme Asma.

## 3. Exemples (mission de 10 000 MAD HT, 300 MAD de frais)

Commission : 2 000 MAD. Commission nette : 1 700 MAD. Sous-traitant : 8 000 MAD.

| Cas | Franchisé | Jalil-NEOXA | Mme Asma |
|---|---|---|---|
| A | 566,67 | 566,67 | 566,66 |
| B ou C | 283,33 | 708,34 | 708,33 |
| D | 0 | 850,00 | 850,00 |
| E | 850,00 (Hatim) | 850,00 | 0 |

Dans le cas C, le franchisé touche en plus 8 000 MAD comme sous-traitant.

Les centimes restants après arrondi sont attribués selon une règle d'arrondi versionnée, pour que la somme des parts soit toujours égale à la commission nette.

## 4. Conditions de mise en œuvre

- Taux, cas, liste des frais et règle d'arrondi : datés, versionnés et administrables, jamais écrits en dur dans le code.
- Montants en unités mineures (centimes), jamais en nombres à virgule flottante.
- Chaque répartition est écrite dans un ledger immuable, de façon transactionnelle et idempotente, auditée, avec émission d'un événement par l'Event Outbox.
- Une répartition garde la version de règle en vigueur au moment du paiement ; un changement de règle ne s'applique qu'aux missions payées après sa date d'effet.
- Un administrateur ne peut pas modifier une part hors d'une nouvelle version de règle validée.

### 4.1 Modification depuis le tableau de bord admin

- Écran « Règle de commission » dans la rubrique Finance de l'administration : affiche la version active, ses taux, sa date d'effet et l'historique des versions.
- Modifier un pourcentage crée une **nouvelle version** avec une date d'effet future ou immédiate ; la version précédente n'est jamais réécrite.
- Contrôles serveur : taux de commission entre 0 et 100 % ; dans chaque cas, la somme des parts franchisé + Jalil-NEOXA + Mme Asma égale 100 % de la commission nette ; motif obligatoire.
- Réservé aux rôles plateforme finance avec authentification renforcée (MFA) ; validation par une seconde personne quand le mode double validation est actif ; action auditée avec émission d'un événement Outbox.
- Les répartitions déjà calculées gardent leur version d'origine.

## 5. Points à confirmer avec Mme Asma

1. Accord sur le taux de 20 % et sur le partage des cas A à E.
2. Liste exacte des frais retirés avant partage.
3. Date d'effet de la règle et traitement des missions déjà en cours.
4. La franchise IT suit-elle aussi les 20 % de commission et le retrait des frais avant partage ?

## 6. Après validation

1. Reprendre la règle dans le Gold Master, dans `AGENTS.md` (« Règles franchise et pot plateforme ») et dans `docs/finance/`.
2. Ajouter la migration de la nouvelle version de règle économique, ses tests pgTAP (cas A à E, arrondi, idempotence, isolation entre organisations) et l'écran d'administration.

**Validation :**

- Jalil-NEOXA : décidé le 2026-12-06
- Mme Asma-Matricia : ________ (date) ________
