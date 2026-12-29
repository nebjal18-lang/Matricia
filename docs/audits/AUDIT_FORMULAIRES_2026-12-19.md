# Audit des formulaires — 2026-12-19

Périmètre demandé : tous les formulaires de la plateforme, avec trois objectifs : bien organisés, très complets, faciles à remplir sans deviner les exigences.

## Méthode et limites

Inventaire automatique de `apps/web/app` et `apps/web/modules` : tout fichier `.tsx` contenant `<form` ou `useActionState`, hors tests. Seuls les formulaires de 4 champs nommés ou plus sont comptés (148 sur 236 fichiers ; les autres sont des boutons d'action). Les mesures sont des **comptages d'attributs dans le code** (`fieldset`, `aria-describedby`/`hint`, `placeholder`, `autoComplete`, listes), pas un rendu réel. Elles servent à classer les formulaires par priorité, pas à prouver un défaut précis : chaque formulaire doit être relu avant modification.

## Résultats chiffrés

| Espace | Formulaires | ≥ 8 champs sans regroupement | Sans consigne par champ | Sans exemple | Liste choisie en texte libre |
|---|---|---|---|---|---|
| Admin | 64 | 31 | 52 | 54 | 11 |
| Client | 31 | 7 | 23 | 28 | 9 |
| Franchisé | 28 | 10 | 25 | 24 | 3 |
| Sous-traitant | 12 | 0 | 10 | 11 | 1 |
| Partagé et public | 13 | 6 | 7 | 12 | 2 |
| **Total** | **148** | **54** | **117** | **129** | **26** |

131 formulaires sur 148 n'ont aucun `autoComplete`.

Le formulaire de profil société (client et sous-traitant) est déjà traité : listes de réponses, consigne et exemple par champ, champs invalides signalés, saisie conservée après erreur, liste des justificatifs obligatoires.

## Formulaires prioritaires (≥ 8 champs, sans regroupement ni consigne)

| Champs | Fichier |
|---|---|
| 40 | `franchise/screens/spaces/command-forms.tsx` |
| 34 | `client/screens/portefeuille/portfolio-panel.tsx` |
| 30 | `client/screens/recompenses/value-forms.tsx` |
| 25 | `admin/screens/providers/providers-panel.tsx` |
| 24 | `admin/screens/finance/boxes-panel.tsx` |
| 23 | `franchise/screens/library/catalog-commands.tsx` |
| 22 | `franchise/screens/performance/performance-panel.tsx` |
| 21 | `franchise/screens/gouvernance/governance-panel.tsx` |
| 19 | `admin/screens/finance/commerce-catalog-panel.tsx` |
| 19 | `admin/screens/signatures/forms.tsx` |
| 18 | `admin/screens/fiscalite-maroc/tax-panel.tsx` |
| 17 | `admin/screens/achats-groupes/volume-negotiate-panel.tsx` |

## Listes choisies en texte libre

Motifs (`reason`) saisis librement dans de nombreux écrans admin et client, devise (`currency`) dans `admin/screens/finance/box-wholesale-workshop.tsx`, pays et ville du registre (`country`, `registeredCity`) dans `admin/screens/organization-identity/panel.tsx`, unités (`units`) dans les formulaires de boîtes et de crédits. Un motif libre est parfois voulu (justification écrite) : à trancher écran par écran, sans transformer les justifications en listes.

## Profil société : champs à ajouter (décision requise)

Le profil société versionné est validé à deux endroits : le schéma du serveur (`actions.ts`) et la fonction SQL `save_client_profile_draft`, qui refuse tout champ inconnu ou invalide. Chaque champ ajouté demande donc une migration, un schéma versionné, la mise à jour du formulaire FR et AR, et des tests pgTAP. Demandes retenues : réorganisation en étapes, champs entreprise, services visés (`library_codes`), pièces et déclarations.

Proposition à valider avant tout développement :

- **Étapes :** 1 Identité, 2 Adresse et contact, 3 Représentant, 4 Activité et services, 5 Pièces et déclarations ; progression visible, brouillon enregistrable.
- **Champs entreprise :** forme du capital et montant, chiffre d'affaires par tranche, nombre de sites, régions d'intervention, certifications, assurance responsabilité civile, coordonnées bancaires (à n'accepter qu'avec un traitement sécurisé, jamais en clair dans le profil).
- **Services visés :** bibliothèques et services recherchés ou proposés, déjà prévus côté base par `library_codes`.
- **Pièces et déclarations :** autres justificatifs, bénéficiaires effectifs, consentements, selon les exigences versionnées dans `client_document_requirement_versions`.

Les données bancaires et les bénéficiaires effectifs sont des données sensibles : elles demandent une décision de conformité (conservation, accès, audit) avant d'être collectées.

## Plan de réalisation

1. **Socle partagé** : composants communs de formulaire (champ avec consigne, groupe, liste de choix, erreurs par champ, saisie conservée), pour que chaque espace n'ait pas sa propre version.
2. **Profil société** : étapes, nouveaux champs, migrations et pgTAP, après validation de la liste ci-dessus.
3. **Espace client**, puis **sous-traitant**, **franchisé**, **admin**, un propriétaire en écriture par fichier.
4. **Autocomplete, libellés, clavier et AR/RTL** vérifiés par les tests d'accessibilité et le spec clavier existants.

## Hors de ce rapport

Aucune modification de production. Les migrations sont à appliquer en local, puis en production par le propriétaire, comme pour les migrations précédentes.

## Avancement (2026-12-19)

Fait pour le profil société (espaces client et sous-traitant, formulaire partagé) :

- Formulaire en 5 étapes (Identité, Adresse et contact, Représentant, Activité et services, Déclarations) avec barre de progression ; l'étape qui contient un champ refusé s'ouvre automatiquement.
- Nouveaux champs facultatifs : capital (saisi en MAD, stocké en centimes), tranche de chiffre d'affaires, nombre de sites, régions d'intervention, certifications, assurance responsabilité civile, services recherchés (`library_codes`).
- Migration `20261219120000_client_profile_company_details_v1.sql` : bornes et listes fermées, clés inconnues refusées ; pgTAP `0443_client_profile_company_details.test.sql` (15/15 en local). **Non appliquée en production.**
- Non collectés, en attente d'une décision de conformité : coordonnées bancaires, bénéficiaires effectifs.

Reste : composants communs de formulaire, puis espaces client, sous-traitant, franchisé et admin selon la liste prioritaire ci-dessus.

### Étapes (suite)

- Composant partagé `modules/shared/ui/wizard.tsx` (barre de progression, Précédent / Suivant, bouton d'envoi à la dernière étape ; les étapes masquées restent dans le formulaire).
- Utilisé par le profil société (5 étapes) et par le devis sous-traitant (4 étapes : Offre, Conditions, Prix, Pièces et envoi).
- Formulaire de demande client : 7 champs, pas d'étapes (pas nécessaire).
- Specs E2E du devis (`mat-func-014`, `p23`, `quote-browser`, `quote-revision-browser`) à adapter : elles remplissent des champs maintenant sur des étapes masquées. Elles exigent un état de session et ne tournent pas sans configuration.

### Étapes (formulaires de catalogue)

- Générateur de questionnaire (`shared/catalogue-builders/questionnaire-builder.tsx`) : 3 étapes (Questionnaire, Première section, Validation).
- Générateur de question (`shared/catalogue-builders/question-builder.tsx`) : 4 étapes (Identification, Textes, Réponse, Validation).
- Laissés sans étapes, volontairement : `admin/screens/spaces/org-forms.tsx` (déjà 4 cartes titrées de 3 à 7 champs, avec un panneau de synthèse à côté qu'il faut garder visible), `marketing-panel.tsx` et `incentives-panel.tsx` (plusieurs petits formulaires dans un même fichier, le compte de 15 à 16 champs vient d'un recouvrement de balises), et `organization-identity/panel.tsx` (révision administrative repliable, à relire avec son propriétaire).
