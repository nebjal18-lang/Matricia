# Règle économique — partenariats Matricia (V1)

**Statut :** autorité métier confirmée Jalil le 2026-11-12 ; reprise dans le Gold Master (décisions prioritaires §5) et `AGENTS.md`.  
**Implémentation code :** migration `supabase/migrations/20261112200000_platform_core_pot_finance.sql` ; test `supabase/tests/0386_platform_core_pot_finance.test.sql` ; constante TS `PLATFORM_CORE_POT_ECONOMICS` (`packages/legal-v41`).  
**Monnaie / exactitude :** unités mineures ou décimaux exacts ; jamais de `float` ; TVA ≠ revenu.

## A — Parts par franchise (inchangées)

| Périmètre | Répartition |
|---|---|
| Bénéfice distribuable **IT** | 50 % Hatim Ahmitech / 50 % Jalil-NEOXA / **0 %** Mme Asma |
| Autres franchises | 50 % franchisé / 25 % Jalil-NEOXA / 25 % Mme Asma |
| Droit d’entrée IT | 0 (Hatim exempt) |

Le bénéfice IT et les bases 50/25/25 restent des ledgers franchise distincts. Hatim conserve 50 % du bénéfice distribuable IT.

**Commission sur les missions (2026-12-06) :** la règle V2 (`PROPOSITION_REGLE_COMMISSION_MISSIONS_V2.md`, mise en œuvre dans `REGLE_COMMISSION_MISSIONS_V2_IMPLEMENTATION.md`) remplace le partage 50/25/25 pour la commission des missions. Le pot Core + droits d'entrée ci-dessous est inchangé.

## B — Pot Core + droits d’entrée (nouveau, distinct)

**Entrent dans le pot (HT acquis, définitifs) :**

- `CORE_SUBSCRIPTION_REVENUE` (accès plateforme)
- droits d’entrée franchise encaissés (`franchise_entry_fee_ledger`), hors IT

**N’y entrent pas :**

- bénéfice / P&L IT
- bases distribuables des autres franchises
- factures client → sous-traitant
- TVA collectée
- crédits encore non alloués / promo à revenu 0 (sauf règle versionnée ultérieure)

**Ordre de calcul :**

```text
Pot = Core HT acquis + droits d’entrée HT acquis
    − remboursements / avoirs liés à ce pot
    − marketing affecté à ce pot (versionné)
    − charges d’exploitation affectées à ce pot (versionnées)
= reste distribuable plateforme
→ 50 % Jalil-NEOXA / 50 % Mme Asma-Matricia
```

Clôture avec snapshot de règle + formule de coûts ; ledger immuable ; audit + outbox ; pas de rewrite de solde.

### D’où viennent les écritures de la caisse (2026-12-25)

- Un produit du pot (abonnement ou droit d’entrée) est accepté depuis les comptes de l’organisation qui a payé, quelle qu’elle soit, parce que la base vérifie que l’écriture est bien celle de la source (montant hors TVA, devise, date).
- Une charge (marketing, exploitation) doit être écrite dans les comptes de l’organisation qui tient la caisse.
- Une annulation doit être écrite dans les mêmes comptes que l’écriture annulée.
- La répartition 50 / 50 ne change pas. **À faire valider par le comptable avant la mise en production.** Implémentation : `supabase/migrations/20261225160000_core_pot_client_revenue_v1.sql` ; test `supabase/tests/0458_core_pot_client_revenue.test.sql`.

### Écran Finance › Caisse 50/50 (2026-12-26)

Page `/administration/finance/caisse-partenaires` (migration `20261226100000_core_pot_admin_screen_v1.sql`, test `supabase/tests/0459_core_pot_admin_screen.test.sql`).

- Lecture : administrateurs, finance et auditeurs. Écriture : `SUPER_ADMIN` ou `FINANCE_MANAGER` avec double facteur.
- La caisse est tenue par une entreprise choisie à l’ouverture (celle de la plateforme), en MAD. Ce choix est définitif.
- Une dépense saisie crée une écriture équilibrée dans les comptes de cette entreprise : charge au débit, trésorerie de la caisse au crédit, montant hors TVA.
- Un versement se fait en deux temps : une première personne note le virement déjà fait (débit d’un compte de capitaux propres par associé, crédit de la trésorerie), une deuxième le confirme avec le justificatif. Le fichier n’est pas conservé, seule son empreinte l’est. Une saisie fausse est annulée par une écriture inverse avant confirmation.
- Il faut donc **deux personnes** de la finance pour payer les associés.
- **À faire valider par le comptable** : les comptes utilisés (charges, capitaux propres par associé, trésorerie).

## C — Séparation obligatoire

| Flux | Qui partage |
|---|---|
| P&L IT après coûts IT | Hatim 50 % / Jalil 50 % |
| Autre franchise | Franchisé 50 % / Jalil 25 % / Asma 25 % |
| Reste pot Core + entrée après charges | Jalil 50 % / Asma 50 % |

Un admin ne peut pas fusionner ni réécrire ces droits hors règle contractuelle versionnée.
