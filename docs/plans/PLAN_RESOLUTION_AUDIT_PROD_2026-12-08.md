# Plan de résolution — audit prod 2026-12-08

Statut : **proposé, en exécution**. Source : audit visuel et fonctionnel de https://matricia-domain.vercel.app/fr (Client, Sous-traitant, Franchisé, Admin, connexion démo).
Branche de travail : `feat/ux-all-pages-audit`. Aucune écriture en production sans autorisation explicite (AGENTS.md).

## Définition de « 100 % fonctionnel »

Un écran est validé quand, pour chaque rôle concerné :
- la page charge sans erreur ni « Service indisponible » ;
- aucun libellé technique, code brut, jargon de développement ou texte anglais visible ;
- aucun chevauchement à 375 px (mobile) ni à 1024 px ;
- les filtres n'ont pas d'option en double ;
- les actions visibles font quelque chose de réel, ou sont absentes ;
- FR et AR (RTL) rendent correctement ;
- les tests associés passent (unitaires, pgTAP/RLS, E2E, accessibilité).

## Périmètre

- Client : 13 pages.
- Sous-traitant : 9 pages auditées, 4 à compléter (certifications, sécurité, notifications, messages détaillés).
- Franchisé : 10 pages auditées, ~12 à compléter (questionnaires, messages, mandat, formulaires de création, relances détaillées).
- Admin : ~27 pages auditées, Support et fiches détaillées à compléter.
- Public et connexion : AUTH-01 à AUTH-07 à vérifier.

## Décisions requises de votre part (bloquantes)

- **D1 — Mode administrateur unique** (Finance › Abonnements) : auto-validation des offres et boxes par un seul admin. Choisir : (a) le désactiver maintenant, (b) le garder avec conditions (durée, audit, notification), (c) autre. Recommandation : (a).
- **D2 — Compte Admin démo** (`demo.admin@matricia.test`) : banni jusqu'en 2999 par le mode administrateur unique, rôle rétabli à la main. Choisir : garder le compte démo actif en permanence, ou le désactiver hors démonstration. Recommandation : actif uniquement pour démo, ban levé et tracé.
- **D3 — Données démo en prod** : `DEMO-PAY-…`, films démo, 309 éléments masqués dans conformité. Choisir : masquer par défaut pour l'admin, ou purger de la prod (purge = action irréversible, à confirmer).

## Phase 0 — Diagnostic (local, sans écriture prod)

Objectif : reproduire chaque P1 en local et identifier la cause.

- P0.1 Lire les migrations et RPC prédiagnostic (règles versionnées) et revue questionnaires. Vérifier que les migrations existent et sont appliquées sur la base prod (liste fournie à l'utilisateur pour exécution).
- P0.2 Lire le sélecteur d'organisation prestataire (`sous-traitant`) : état par défaut, source des options, action de sélection.
- P0.3 Reproduire en local avec Supabase Docker (`supabase_db_Matricia`) et `pnpm dev`.
- Sortie : une cause racine par item, écrite dans ce fichier.

### Résultats Phase 0 (2026-12-08)

- **P0.1 Prédiagnostic / revues questionnaires** : local OK. Tables `prediagnostic_rule_versions`, `prediagnostic_rule_decisions` et RPC `get_prediagnostic_rules_v1` présentes, migrations `20261206190000` et `20261206200000` appliquées. Le loader (`apps/web/modules/admin/data/prediagnostic-rules/repository.ts`) renvoie `UNAVAILABLE` sur toute erreur de requête ou de schéma. Cause probable en prod : migrations `20261206190000` / `20261206200000` non appliquées. **Non vérifié en prod.** Vérification lecture seule à faire par l'utilisateur :
  ```sql
  select version from supabase_migrations.schema_migrations where version >= '20261206173000' order by version;
  select to_regclass('public.prediagnostic_rule_versions') as versions, to_regclass('public.prediagnostic_rule_decisions') as decisions, to_regproc('public.get_prediagnostic_rules_v1') as rpc;
  ```
  Si une migration manque, la fournir en fichier `docs/operations/APPLIQUER_<version>_PROD.sql`. Aucune exécution par l'agent.
- **P0.2 Sélecteur sous-traitant** : ce n'est pas un bug technique. `selectProviderMembership` (`apps/web/modules/provider/data/spaces/organization-context.ts`) n'auto-sélectionne rien quand il y a plusieurs organisations (choix délibéré). Le démo sous-traitant a plusieurs organisations, donc l'écran affiche un état « Choisissez une organisation » sans liste cliquable. Le sélecteur est une petite liste déroulante en haut, peu visible. Correction proposée : D4 ci-dessous.

## Décision D4 (nouvelle)

- **D4 — Compte multi-organisations sous-traitant** : garder le choix explicite (recommandé, conforme au code), mais afficher dans l'état « Choisissez » une liste de cartes cliquables (une par organisation). Alternative : sélection par défaut de la dernière organisation utilisée. Recommandation : cartes cliquables.

## Phase 1 — P1 bloquants (code)

- P1.1 Prédiagnostic admin : rétablir le chargement des règles (fichier, migration ou RPC manquante).
- P1.2 Questionnaires › Revues : même chemin de diagnostic que P1.1.
- P1.3 Sous-traitant : sélecteur d'organisation fonctionnel, sélection par défaut si une seule organisation.
- P1.4 Finance › Abonnements : selon D1. Si (a), désactiver le mode et tester la double validation.
- P1.5 Compte démo : selon D2. Code : message d'erreur `role-missing` sans texte de développement ; procédure de réactivation documentée.

Preuves : test unitaire + test E2E par item, capture avant/après.

## Phase 2 — P2 visuels, parcours et contenu (code)

Par domaine, un seul propriétaire en écriture par fichier.

- Design system partagé (propriétaire : design) :
  - filtres avec option en double (Demandes, Qualité, Fournisseurs, Clients) ;
  - titres d'onglet par page (plus « Matricia » seul) ;
  - 404 localisée, avec navigation ;
  - chevauchement des chips KPI à 375 px.
- Client (propriétaire : client) :
  - Diagnostics : brouillon et CTA ;
  - Demandes : statut « Aucun prestataire disponible » retiré de la liste des statuts, CTA « Comparer » désactivé sans offre ;
  - Documents : dépôt désactivé sans dossier cible ;
  - Notifications : titre « Résumé administrateur » retiré ;
  - Crédits : erreur de paiement avec action ou message neutre ;
  - Abonnement : « — » remplacé par un libellé explicite ;
  - Sessions : user-agent lisible, expiration renseignée.
- Sous-traitant (propriétaire : sous-traitant) :
  - Qualification : questionnaire cohérent avec « Aucun requis » ;
  - compteur d'étapes cohérent ;
  - arabesques décoratifs sans texte coupé ;
  - libellé « Argent » aligné sur l'URL `facturation`.
- Franchisé (propriétaire : franchise) :
  - Qualité : traduire `OPEN` et autres codes ;
  - Accueil et Fournisseurs : compteurs et alertes cohérents avec les données ;
  - Performance : base de calcul affichée pour « Missions réalisées » ;
  - Relances : lire la donnée réelle.
- Admin (propriétaire : admin) :
  - Revues de capacités : codes bruts traduits ;
  - Conformité : `VERIFIED` traduit, « Étape 5 » expliquée ;
  - Facturation et Préparation : texte de développement retiré ;
  - Rapprochement des coûts : texte de pagination conditionnel ;
  - Navigation Business : routes `mise-en-relation`, `devis`, `contrats` vérifiées ou retirées de la navigation.
- Données démo (propriétaire : admin/données) : selon D3.

## Phase 3 — P3 nettoyage (code)

- Retirer les messages de développement (`demoRoleMissing`, « provisionnement local ») de `apps/web/app/[locale]/connexion/messages.ts`.
- Valider `next`, `organizationId`, `workspace` (AUTH-05) : liste blanche et tests.
- AUTH-01 à AUTH-07 : contrôle, correction si confirmé.
- AUTH-03/04 : contrôler la liste des 120 comptes démo, les régions et l'isolation.
- Performance espace franchise : mesure avant/après.

## Phase 4 — Non vérifié à auditer

- Sous-traitant : certifications, sécurité, notifications, messages détaillés.
- Franchisé : questionnaires, messages, mandat, formulaires de création, relances détaillées.
- Admin : Support, fiches détaillées (organisation, demande, diagnostic, litige).
- Chaque écran : audit visuel 375 px, 1024 px, FR et AR.

## Phase 5 — Tests et validation

- Typage strict, lint, tests unitaires : tous verts.
- pgTAP / RLS : toutes les suites vertes (échecs actuels à trier).
- E2E par rôle (Client, Sous-traitant, Franchisé, Admin) : parcours critiques.
- Accessibilité (clavier, libellés, contraste) sur les écrans modifiés.
- Audit indépendant (agent d'audit distinct du code audité) avant clôture.

## Phase 6 — Livraison

- Mise à jour de `docs/progress/PROJECT_STATE.md` avec traçabilité et résultats.
- Liste des migrations à appliquer en prod, fournie à l'utilisateur. **Aucune exécution prod par l'agent.**
- PR #58 : résoudre l'état UNSTABLE avant fusion.

## Actions prod à exécuter par l'utilisateur (aucune par l'agent)

- Migrations prédiagnostic et revues questionnaires (après diagnostic Phase 0).
- Levée ou maintien du ban du compte démo (D2).
- Désactivation du mode administrateur unique (D1), si choisi.

## Risques

- Les sessions liées sont en échec ou idle (limites de session). Une seule écriture par fichier : coordination nécessaire.
- Le texte de certaines pages est mélangé avec de la donnée démo : vérifier chaque libellé dans le code source avant changement.
- Sans D1 et D2, les P1 de sécurité et de gouvernance restent ouverts.
