# Règle de commission sur les missions V2 : mise en œuvre

Source : `PROPOSITION_REGLE_COMMISSION_MISSIONS_V2.md` (adoptée par Jalil-NEOXA le 2026-12-06 ; validation de Mme Asma-Matricia à recueillir).
Elle remplace la partie « parts par franchise » 50/25/25 pour la commission des missions. Le pot Core + droits d'entrée (`REGLE_ECONOMIQUE_PARTENARIAT_CORE_ENTREE_V1.md`) est inchangé.

## Données (migration `20261206130000_mission_commission_rule_v2.sql`)

| Table | Rôle |
|---|---|
| `mission_commission_rule_versions` | Version datée : taux de commission normal et taux du cas F (points de base), liste des frais, arrondi, TVA exclue, motif, empreinte. Insertion seule. |
| `mission_commission_rule_cases` | Parts des 9 cas (A à E, F, F_FRANCHISE, PRIME, PRIME_FRANCHISE) en fractions exactes : franchisé, Jalil-NEOXA, Mme Asma, sous-traitant apporteur ; somme = dénominateur ; Mme Asma = 0 en cas E ; apporteur payé seulement en PRIME*. |
| `provider_client_invitations` / `provider_client_referrals` | « Inviter mon client » : invitation d'un client par un sous-traitant (jeton haché), attribution immuable à l'acceptation, une seule origine par client. |
| `mission_commission_introduction_bonuses` | Prime d'apport : clé primaire = client invité, donc une seule prime par client même en paiements concurrents. |
| `mission_commission_rule_decisions` | Approbation ou refus, date d'effet réelle = la plus tardive entre la date demandée et la décision (jamais rétroactive). |
| `mission_commission_allocations` | Répartition d'un paiement de mission confirmé : version figée à `paid_at`, attribution figée, prix HT, commission, frais, net, part sous-traitant. Unique par paiement. |
| `mission_commission_fee_lines` | Frais déduits, limités aux catégories de la version. |
| `mission_commission_ledger_entries` | Ledger immuable : 4 lignes (franchisé, Jalil-NEOXA, Mme Asma, sous-traitant apporteur), somme exacte contrôlée à la validation. |

Toutes les tables sont immuables (trigger), en RLS restrictive : lecture réservée aux rôles plateforme finance (SUPER_ADMIN, MATRICIA_ADMIN, FINANCE_MANAGER, READ_ONLY_AUDITOR) ; un franchisé ne lit que ses propres répartitions ; clients et sous-traitants ne lisent rien.

## Calcul

1. Commission = prix HT × taux, arrondi au centime le plus proche (moitié vers le haut). Sous-traitant = prix HT − commission.
2. Commission nette = commission − frais de la liste versionnée (refus si les frais dépassent la commission).
3. Cas F : le client a été invité par ce sous-traitant (taux réduit, 10 % au seed) ; F_FRANCHISE si un franchisé a amené ce sous-traitant. PRIME : client invité par un autre sous-traitant et aucune prime encore versée pour ce client (taux normal) ; PRIME_FRANCHISE si un franchisé a amené le sous-traitant réalisateur. Les allocations d'un même client sont sérialisées (verrou) et la prime est unique en base. Sinon : E si la franchise est IT ; C si l'organisation opératrice de la franchise est le sous-traitant ; sinon A, B ou D selon les invitations réseau acceptées de cette franchise (`franchise_network_referrals`, enregistrées à l'acceptation et immuables) pour le client et le sous-traitant.
4. Partage : parts arrondies vers le bas, puis centimes restants à la plus grande fraction restante, à égalité à la plus grande part, puis dans l'ordre franchisé, Jalil-NEOXA, Mme Asma. Cette règle reproduit les exemples de la proposition (A : 566,67 / 566,67 / 566,66 ; B et C : 283,33 / 708,34 / 708,33).

Le même partage existe en TypeScript (`splitMissionCommissionNet`, `packages/legal-v41`) pour les tests ; la base reste la seule autorité.

## Fonctions

| Fonction | Accès | Effet |
|---|---|---|
| `propose_mission_commission_rule_v2` | SUPER_ADMIN ou FINANCE_MANAGER, AAL2 | Nouvelle version (taux 0–100 %, parts = 100 % par cas, motif obligatoire). Audit + Outbox. Idempotente. |
| `decide_mission_commission_rule_v2` | idem, autre personne que l'auteur ; l'auteur seulement pendant le mode administrateur unique (auto-validation auditée) | Approuve ou refuse. Audit + Outbox. |
| `allocate_mission_commission_v2` | idem | Répartit un paiement `direct_client_provider_payments` confirmé lié à une mission. Transactionnelle, idempotente, unique par paiement, audit + Outbox. |
| `invite_provider_client_v1` / `accept_provider_client_invitation_v1` | PROVIDER_OWNER ou PROVIDER_MANAGER / CLIENT_OWNER ou CLIENT_ADMIN, AAL2 | Invitation et acceptation, idempotentes, audit + Outbox (`ProviderClientInvitationQueuedV1`). |
| `get_mission_commission_rules_v2` | rôles de lecture finance | Version active, historique, exemple chiffré calculé par la base. |

## Mission IT ou hors IT (migration `20261229100000_mission_commission_it_by_mission_v1.sql`)

Règle confirmée par le propriétaire le 29/12/2026 : **Mme Asma ne reçoit rien sur une mission IT, et reçoit une part sur toutes les autres**. Le métier est celui de la mission (bibliothèque de la demande d'origine), pas celui de la franchise choisie.

- Mission IT : la franchise IT est obligatoire (cas E) ; sinon la répartition est refusée.
- Mission hors IT rattachée à la franchise IT : cas C, A, B ou D. Le franchisé IT touche sa part s'il a amené le client ou le sous-traitant (hypothèse annoncée au propriétaire, non encore confirmée).
- Cas F et PRIME sur une mission IT (confirmé par le propriétaire le 30/12/2026) : Mme Asma ne reçoit rien non plus. La franchise IT est obligatoire. Le taux de commission (10 % en F) et la prime d'apport (1/6) restent inchangés ; le reste est partagé comme le cas E, Hatim Ahmitech / Jalil-NEOXA à parts égales. Le partage à parts égales de la part retirée à Mme Asma est confirmé par le propriétaire le 30/12/2026.
- Un autre franchisé qui a amené le client ou le sous-traitant ne reçoit rien sur une mission IT (décidé par le propriétaire le 30/12/2026).
- File de répartition (migration `20261230120000_mission_commission_it_suggestion_v1.sql`) : pour une mission IT, elle propose une franchise IT en activité, et non plus la franchise qui a amené le client ou le sous-traitant. Sans cela, une mission IT sans invitation, ou amenée par un autre franchisé, ne pouvait pas être répartie depuis l'écran. Si aucune franchise IT n'est en activité, l'écran l'explique et la répartition attend.
- Les répartitions déjà enregistrées sont immuables et ne sont pas recalculées.

## Seed

Version 1 : commission 20 %, cas F 10 % ; frais `PAYMENT_FEE`, `MISSION_REFUND`, `MISSION_CREDIT_NOTE` ; cas A 1/3·1/3·1/3, B et C 2/12·5/12·5/12, D 0·1/2·1/2, E 1/2·1/2·0 ; F 0·1/2·1/2 ; F_FRANCHISE 2/12·5/12·5/12 ; PRIME 0·5/12·5/12 + 2/12 apporteur ; PRIME_FRANCHISE 2/12·4/12·4/12 + 2/12 apporteur ; en vigueur le 2026-12-06 à 00:00 (heure de Casablanca).

## Écran

`/[fr|ar]/administration/finance/regle-commission` (lien « Règle de commission » dans les ateliers Finance) : version en vigueur, parts par cas, exemple 10 000 MAD HT / 300 MAD de frais calculé par la base, versions en attente avec décision, formulaire de nouvelle version, historique.

## Points ouverts

- Validation de Mme Asma (section 5 de la proposition) : taux, liste exacte des frais, date d'effet, application des 20 % et des frais à la franchise IT. Le seed applique la même version au cas E ; une nouvelle version suffit pour changer.
- Frais supérieurs à la commission : refusés (la proposition ne dit pas comment les traiter).
- La franchise de rattachement d'une mission est choisie par la finance à la répartition (aucun lien mission → franchise n'existe dans le schéma).
- Le prix HT est proposé d'après le devis signé et plafonné à la part hors taxe du montant payé (montant payé divisé par 1 + le plus petit taux de TVA des lignes du devis ; sans ligne de devis, le montant payé reste la borne).
- L'encaissement de la commission est tracé sur la répartition (`mission_commission_receipts_v1`, commande `record_mission_commission_receipt_v1`, finance avec double authentification, en une ou plusieurs fois, montant HT). Aucune facture avec TVA ni écriture comptable n'est créée.
- Le moteur de facturation de commission prestataire existant (`provider_payable_events.commission_basis_points`) n'est pas alimenté par ces répartitions et n'est pas aligné sur ce taux : à décider avant toute facturation.
- « Inviter mon client » (cas F) : écran sous-traitant `/{locale}/sous-traitant/inviter-client`, courriel FR/AR envoyé par le worker via l'Event Outbox (`ProviderClientInvitationQueuedV1`, consommateur `PROVIDER_CLIENT_INVITATION`, migration `20261206140000_provider_client_invitation_delivery_v1.sql`) et page d'acceptation `/{locale}/invitation-prestataire` : le client connecté avec l'adresse invitée choisit son organisation et confirme ; l'attribution est alors figée.
- Cas F_FRANCHISE (1/6 franchisé) : à confirmer avec Mme Asma ; administrable.
- Gold Master : à mettre à jour après la validation de Mme Asma (section 6 de la proposition). Non modifié ici.
