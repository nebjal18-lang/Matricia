# Audit de mise en production — Matricia — 2026-12-04

## Périmètre et méthode

- **Cible demandée** : `matricia-domain-git-codex-82a4d9-…vercel.app/fr`. Je n'ai pas pu y accéder : le réseau du conteneur bloque cet hôte, et une preview Vercel est en général protégée par authentification. L'audit porte donc sur le **code de la branche par défaut `codex/audit-final-2026-09-15` (commit `2c60d99c`)**, exécuté en local.
- **Exécuté réellement** :
  - `pnpm typecheck` : OK.
  - `pnpm lint` : OK, avec 2 avertissements.
  - App Next.js lancée en local, avec crawl Playwright de 23 routes publiques FR/AR en 1440 px et 360 px, plus axe-core WCAG 2 A/AA.
  - Les **635 migrations appliquées sur un Postgres Supabase 17 vierge** (auth + storage officiels), sans erreur, puis audit SQL du schéma : RLS, droits, fonctions SECURITY DEFINER, types monétaires.
- **Non exécuté** : les espaces connectés (client, sous-traitant, franchise, admin) n'ont pas été parcourus dans un navigateur. Le provisioning des personas exige la pile Supabase CLI officielle et le MFA TOTP. Ils ont été **revus dans le code uniquement**.

Légende : **P0** = bloquant production · **P1** = à corriger avant lancement · **P2** = qualité/dette.

---

## 1. Sécurité

| # | Prio | Constat | Où | Correction |
|---|---|---|---|---|
| S1 | **P0** | **Contournement complet de l'authentification et du MFA.** Le bouton « Connexion automatique » de la page de connexion ouvre, sans mot de passe, une session Client / Sous-traitant / Franchisé / **Admin**. Le serveur génère un magic link avec la clé `service_role`, **supprime les facteurs TOTP existants, en ré-enrôle un et le valide lui-même** pour obtenir une session AAL2. La fonction est activable en production par `MATRICIA_DEMO_ACCESS_ENABLED=true` + `MATRICIA_DEMO_PRODUCTION_ACCESS_ENABLED=true`. Le commit `fix(auth): allow explicit demo access on primary Vercel deployments` montre qu'elle a été ouverte sur Vercel. | `app/[locale]/connexion/demo-*.ts(x)`, `modules/shared/lib/demo-access.ts` | Retirer tout ce code du build de production : module exclu à la compilation, pas seulement un flag d'environnement. Supprimer `MATRICIA_DEMO_PRODUCTION_ACCESS_ENABLED`. Vérifier sur chaque environnement Vercel que ces variables sont absentes. Si une preview pointe vers une base contenant de vraies données, considérer qu'elle a pu être exposée. |
| S2 | **P0** | **Données et fonctions de démo dans les migrations de production.** 13 migrations `*demo*` / `*fixture*` / `*film*`. Fonctions `reset_demo_workspace_v1` et `reset_demo_box_network_v1` (suppressions massives) **exécutables par `authenticated`**, protégées seulement par la ligne `private.admin_execution_environment_v1`. Si cette ligne vaut `STAGING` en production, un admin peut effacer des données. | `supabase/migrations/2026111816*`, `20261125*`, `20261202090000*` | Déplacer tout le « démo » dans `supabase/seed` ou des scripts staging. Révoquer l'EXECUTE `authenticated` sur ces fonctions. Ajouter un test CI : aucune fonction `*demo*` dans le schéma de production. |
| S3 | P1 | **Code démo mêlé à la logique métier** (102 fichiers mentionnent « demo »). Exemples : générateur de réseau grossiste factice `admin/data/wholesale/demo-network.ts` ; supervision qui injecte des organisations démo `admin/data/supervision/repository.ts:81` ; détection de démo par regex sur le texte `admin/data/command-center/view-model.ts:144` ; paramètre `?fixtures=1` exposé dans l'admin. C'est contraire à la règle « aucun workflow V1 fictif ». | `modules/admin/**` | Isoler dans un package `@matricia/demo` qui n'est pas importé en production. |
| S4 | P1 | Fonctions SECURITY DEFINER **sans contrôle d'appelant** et exécutables par tout utilisateur connecté : `admin_case_is_lab_fixture_v1` et `admin_lab_organization_name_v1` (permettent de tester l'existence et le nom d'une organisation). `create_client_prepared_mission_v1` fait `SELECT … FOR UPDATE` sur n'importe quel contrat **avant** de vérifier les droits (verrouillage possible par un tiers). | migrations | Révoquer EXECUTE ou ajouter un garde en tête. Faire le contrôle d'autorisation avant tout verrou. |
| S5 | P1 | Surface RPC très large : **790 fonctions SECURITY DEFINER exécutables par `authenticated`**. Aucune n'est sans `search_path`, ce qui est bien, mais il faut une revue systématique. | DB | Test SQL automatique : toute fonction `SECURITY DEFINER` exposée doit appeler un garde `private.*`/`auth.uid()` dans ses premières instructions. Liste d'exceptions revue. |
| S6 | P1 | CSP de production avec `script-src 'unsafe-inline'`, ce qui affaiblit la protection XSS. | `apps/web/next.config.ts` | Passer aux nonces : Next 16 le permet via le proxy. |
| S7 | P2 | Pas de limitation de débit visible sur les formulaires publics (contact, diagnostic, besoin, inscription). Seules l'OTP de connexion et les dictionnaires en ont. | `modules/public/**` | Ajouter un rate-limit par IP et par e-mail, plus un captcha invisible sur contact et inscription. |
| ✅ | — | **Points solides vérifiés sur la base** : RLS active sur **681/681 tables** ; aucune table accessible par `anon` ; aucune écriture directe par `authenticated` (tout passe par RPC) ; aucun `float`/`double` dans le schéma ; ledgers sans UPDATE/DELETE ; vues en `security_invoker` ; 32 workers sur 16 protégés par `CRON_SECRET` ; en-têtes HSTS, X-Frame et Permissions-Policy présents. | | |

## 2. Bugs fonctionnels et techniques observés

| # | Prio | Constat | Correction |
|---|---|---|---|
| B1 | **P0** | **Page 404 non traduite** : `/fr/page-inexistante` affiche le 404 Next.js par défaut **en anglais** (« This page could not be found »), sans en-tête ni pied de page. Il n'existe ni `app/not-found.tsx` racine, ni `global-error.tsx`. | Ajouter un `not-found.tsx` et un `global-error.tsx` racine qui réutilisent `NotFoundScreen`. |
| B2 | P1 | `app/[locale]/not-found.tsx` force `locale="fr"` : un 404 sous `/ar/...` s'affiche en français et en LTR. | Lire la locale depuis l'URL (headers ou segment). |
| B3 | P1 | Seules 6 sections ont un `error.tsx`. Franchise, sous-traitant, organisation, messagerie, signatures, etc. n'en ont pas : en cas d'erreur, l'écran est blanc ou générique. | `error.tsx` traduit FR/AR dans chaque espace. |
| B4 | P1 | Titres `<title>` incohérents : `/fr/inscription` reprend le titre de l'accueil ; le titre de l'accueil (« Transformez un besoin métier… ») ≠ son H1 ; la moitié des pages n'ont pas le suffixe « \| Matricia » ; en AR la marque est tantôt « Matricia », tantôt « ماتريسيا » ; le 404 a pour titre « Matricia ». | Gabarit `generateMetadata` unique : `«Titre page» \| Matricia`, marque fixée par locale. Ajouter description et OpenGraph par page. |
| B5 | P1 | `/fr/abonnements` affiche « Offres momentanément indisponibles » quand aucune offre n'est publiée. **La page de prix ne montre aucun prix.** | Publier au moins les offres V1 avant le lancement. Sinon retirer « Abonnements » de la navigation. |
| B6 | P2 | Lint : 2 variables inutilisées (`provider/data/home/view-model.ts:185`, `public/data/need-intent/model.ts:311`). | Supprimer. |

## 3. Design — incohérences visibles (captures 1440 px et 360 px)

| # | Prio | Constat | Correction |
|---|---|---|---|
| D1 | **P0** | **Deux identités visuelles différentes.** L'accueil a un header sombre transparent, des CTA **rouges**, des titres **serif**. Toutes les autres pages publiques ont un header beige, des CTA **bleus**, des titres sans-serif. Le diagnostic a encore un 3ᵉ header et un 3ᵉ pied de page (une ligne). La connexion a un 4ᵉ pied de page (bandeau « Bâtir aujourd'hui le Maroc de demain »). | Choisir **une** direction (Design Authority Version A), puis **un** `PublicShell` (header, footer, boutons) pour toutes les pages. |
| D2 | P1 | Design system éclaté : 6 feuilles CSS par espace (~15 000 lignes : client 3 681, admin 2 718, franchise 2 592…), **5 préfixes de variables** (`--mat-`, `--client-`, `--ad-`, `--jp-`, `--diag-`), **138 couleurs hex distinctes**. `packages/ui` ne contient que des tokens, les composants sont dans `apps/web/modules/shared/ui`. | Consolider les tokens dans `packages/ui` avec une seule palette et un seul préfixe, et migrer les CSS d'espace vers les composants partagés. |
| D3 | P1 | Polices système non garanties : `Georgia`, `Iowan Old Style`, `Palatino`, et **`Segoe Script` cursive** (absente sur Android et Linux, rendu aléatoire). Les titres serif n'ont **pas de glyphes arabes** et retombent sur la police système en AR. | Auto-héberger 2 familles (latin et arabe, ex. Noto Sans Arabic déjà présent), supprimer la cursive. |
| D4 | P1 | **Texte incrusté sur les images coupé ou illisible** : « Des projets d'aujourd'hui pour un Maroc de demain » tronqué (Abonnements, À propos, Services, Franchise) ; sur la connexion, le titre bleu foncé sur la photo est **illisible** (contraste quasi nul) ; sur Contact, le texte vertical « DES TALENTS POUR DEM… » est tronqué. | Retirer les incrustations, ou les poser sur un voile avec contraste ≥ 4.5:1 et une largeur contrainte. |
| D5 | P1 | Page **Professionnels** (`/fr/fournisseur`) : l'assistant d'inscription en 3 colonnes est écrasé. Libellés tronqués (« Informati… », « Commu… », « Rechercher un servi »), bouton « J'ai déjà un compte » qui déborde à gauche, « Continuer mon inscription » sur 3 lignes. | Ne pas embarquer le wizard dans la page marketing : faire un CTA vers `/inscription?profil=professionnel`, avec un wizard plein écran à une colonne. |
| D6 | P2 | Une même photo (Koutoubia sous une arche) est réutilisée sur 5+ pages, et les images semblent générées. | Varier les visuels, de préférence avec des photos réelles. |
| D7 | P2 | Accueil : grand vide sous les CTA du hero ; « Proposer mes services » en texte gris peu visible ; slogan « DES EXPERTISES AU SERVICE DE VOS AMBITIONS » flottant sans rôle ; footer déséquilibré (logo à gauche, liens à droite, aucun contact ni adresse). | Resserrer le hero, faire de « Proposer mes services » un vrai lien secondaire, compléter le footer (contact, adresse, réseaux, langue). |
| ✅ | — | axe-core : **0 violation WCAG A/AA** sur les 23 routes publiques testées ; aucun débordement horizontal à 360 px ; RTL correct (`dir="rtl"`, flèches inversées). | | |

## 4. Compréhension utilisateur et contenu

| # | Prio | Constat | Correction |
|---|---|---|---|
| U1 | **P0** | **Le catalogue est exposé au public**, contrairement à `docs/refonte-sans-catalogue/`. `/fr/services` a pour titre « 200 services organisés dans 10 bibliothèques actives » et liste ~200 cartes. Toutes ont **la même description générique** : « Prestation structurée de X comprenant cadrage, exécution, contrôle, documentation et réception ». La page contient aussi **deux barres de recherche** et **deux « Choisir un domaine »**. | Garder les 10 domaines et le « Que cherchez-vous ? » guidé, et retirer la liste des 200 services du public. Si une page service est gardée, écrire de vraies descriptions. |
| U2 | **P0** | **Trop de portes d'entrée concurrentes** pour un dirigeant : « Analyser mon entreprise », « Décrire un besoin précis », « Proposer mes services », « Créer un compte », « Voir les offres », « Je cherche à proposer mon expertise », et le wizard sur `/fournisseur`. Les noms changent : Professionnel / Sous-traitant / Fournisseur / Prestataire. | Réduire à 2 parcours (**Entreprise** et **Professionnel**) avec un seul vocabulaire : « Professionnel » côté public, à aligner aussi dans les routes (`/fournisseur` et `/sous-traitant`). |
| U3 | P1 | **Jargon interne visible.** Accueil : « Exemple compact ». Franchise : « Une bibliothèque Matricia est un catalogue métier… questions, règles et critères ». Admin : « **Hors film 1→11** », « Retour au film métier » (12 pages), « **Validations externes V4.1** », « Modules V4.1 ». Code `MAT-FUNC` dans un message franchise. | Réécrire en langage utilisateur. Supprimer toute référence V4.1 / film / MAT-FUNC / fixtures de l'UI. |
| U4 | P1 | `/fr/entreprises` : la page est très pauvre, et la phrase « L'aperçu ci-dessous est illustratif. Aucune donnée Client réelle n'est exposée. » ne renvoie à **aucun aperçu**. Le H1 « Entreprises » ne dit pas ce que l'on gagne. | Ajouter l'aperçu promis ou retirer la phrase. Réécrire le H1 autour du bénéfice. |
| U5 | P1 | **Contact** : aucune adresse, aucun téléphone, aucun e-mail (« L'adresse est communiquée si nécessaire depuis l'espace sécurisé »). Cela nuit à la crédibilité B2B, et les mentions légales marocaines imposent une identification de l'éditeur. | Afficher la raison sociale, le RC/ICE, l'adresse du siège, un e-mail et un téléphone. |
| U6 | P1 | Abonnements : H1 « Souscrivez après une proposition écrite » et « Aucun prix ou quota n'est actuellement présenté » : l'utilisateur ne comprend pas ce qu'il achète. Le lien « Déjà client ? Gérer mon abonnement » est collé au bord gauche, hors grille. | Montrer les formules et leur prix de départ (ou « sur devis » assumé), et réaligner le lien. |
| U7 | P1 | Faute dans le slogan affiché sur toutes les pages : « **Des** bonnes rencontres » → « **De** bonnes rencontres pour de vrais progrès ». | `modules/public/ui/site/public-copy.ts:5`, `modules/public/data/journey/copy.ts:52-53`. |
| U8 | P2 | Franchise : le H1 est rendu comme un petit paragraphe. L'inscription propose « Candidat franchisé » au même niveau que Entreprise et Professionnel, ce qui crée de la confusion. | Mettre un vrai H1 visuel. Sortir le profil franchise de l'inscription standard (lien depuis `/franchise`). |

## 5. Architecture et maintenabilité

| # | Prio | Constat | Correction |
|---|---|---|---|
| A1 | P1 | **Code minifié à la main** : 3 317 lignes de plus de 300 caractères dans 810 fichiers, **544 lignes de plus de 1 000 caractères**. Exemples : `client/data/portfolio/server-repository.ts:103`, les routes API. Ce code ne se relit pas et ne se revoit pas. | Ajouter Prettier (`printWidth` 120) en CI, appliquer le formatage en un commit dédié, et rendre la règle bloquante. |
| A2 | P1 | Fichiers d'écran énormes : `franchise/screens/spaces/boards.tsx` (1 636 lignes), `provider/.../boards.tsx` (1 174), `admin/.../actor-boards.tsx` (1 070), `public/ui/journey/need-flow.tsx` (1 050). 292 fichiers `"use client"`. | Découper par écran, et garder la logique dans `packages/application`. |
| A3 | P1 | Routes génériques fourre-tout : `franchise/[...slug]`, `sous-traitant/[...slug]`, `administration/[space]/[itemId]/[action]`, `administration/v4-1/[module]`. Elles rendent la navigation, les droits et le SEO opaques, et peuvent servir des écrans non prévus. | Routes explicites par écran, avec un `notFound()` strict ailleurs. |
| A4 | P1 | **635 migrations**, dont 51 de type fix/repair/harden et 13 de démo. Le temps de mise en place d'une base neuve et le risque de dérive augmentent. | Faire une migration *baseline* (squash) avant la première production, et garder ensuite des migrations incrémentales propres. |
| A5 | P1 | Crons Vercel **à la minute** (notifications, domain-schedulers, marketing-media, subscription-credit-grants) : il faut un plan Vercel Pro, et `apps/worker` + `railway.json` existent aussi, donc il y a deux orchestrateurs possibles. `vercel.json` est dupliqué (racine et `apps/web`). | Choisir un seul orchestrateur (Railway worker *ou* Vercel cron) et un seul `vercel.json`. |
| A6 | P2 | Dépôt de **395 Mo** (`.git`). `docs/` pèse 425 Mo (captures : `docs/design` 200 Mo, `docs/provider-completion` 137 Mo). Il y a aussi `matricia_gold_v2/` (8,7 Mo), plusieurs fichiers « START_HERE / LIRE_EN_PREMIER / PROMPT_CODEX » à la racine, et **~25 branches distantes** non nettoyées. | Sortir les preuves et captures du dépôt (stockage d'artefacts CI), archiver les anciens prompts, supprimer les branches fusionnées. |
| A7 | P2 | `packages/*` existe, mais une grande partie de la logique (view-models, repositories, règles d'affichage des statuts) reste dans `apps/web/modules/*/data`. | Déplacer les règles métier vers `packages/domain` et `packages/application`. |

## 6. Prérequis de mise en production hors code

1. Variables de production : vérifier l'**absence** de toute variable `MATRICIA_DEMO_*`, `PAYMENT_PROVIDER=DEMO` et `PAYMENT_WEBHOOK_SECRET_DEMO`. Le code refuse déjà DEMO en production pour les paiements.
2. `private.admin_execution_environment_v1` doit valoir `PRODUCTION` dans la base de prod.
3. Fournisseurs réels configurés et testés : SMTP/Resend, CMI ou PayPal live, YouSign, ClamAV. `PLANS.md` indique « Activation externe et production non certifiées ».
4. Mentions légales complètes : éditeur, RC, ICE, siège, hébergeur, conformité loi 09-08 / CNDP.
5. Nom de domaine final, HSTS preload, sauvegardes PITR Supabase, monitoring et alerting (l'heartbeat existe).
6. Passer de vrais parcours E2E authentifiés sur la pile de staging : ce que cet audit n'a pas pu faire.

## Ordre de traitement recommandé

1. **S1, S2** (sécurité) → **B1** (404) → **D1** (un seul shell public) → **U1/U2** (catalogue public et portes d'entrée).
2. U3–U7, D3–D5, B2–B5, S3–S6.
3. Dette : A1–A7, D2, D6–D7, S7.
