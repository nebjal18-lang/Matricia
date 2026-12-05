# Espace admin — plan complet du tableau de bord cible (2026-12-05)

Source d'autorité : Gold Master V4 FINAL — §9 (Administrateur), §18 (Administration centrale, ADM-001…044), §22 (navigation, À traiter aujourd'hui, invariants, P&L), MAT-FUNC-065/066/068.
Point de départ : `docs/audits/ADMIN_SPACE_CONTENT_ANALYSIS_2026-12-04.md` (refonte de forme déjà livrée : libellés, filtres de test, erreurs d'accès).

## 0. Objectif et mesure de réussite

Le tableau de bord répond en 10 secondes à « que dois-je faire maintenant ? ».

| Indicateur | Cible |
|---|---|
| Tâche admin type (valider un client, trouver l'impayé le plus ancien, trancher un litige) | ≤ 3 clics, ≤ 30 s |
| Dossiers en dépassement de délai par semaine | en baisse continue |
| Pages de premier niveau dans le menu | 7 rubriques (§22.1), 1 seul niveau de sous-menu |
| Codes techniques visibles | 0 |

## 1. Deux modes de l'accueil

1. **Mise en place (avant lancement)** — checklist « Prêt à lancer ? » en tête tant qu'un prérequis manque.
2. **Exploitation** — « À traiter aujourd'hui » toujours premier (§22.2, MAT-FUNC-065), puis compteurs, puis santé du business.

Le basculement est calculé côté serveur (pas de choix manuel) ; la checklist reste accessible depuis Vue générale.

### 1.1 Checklist « Prêt à lancer ? »

| Bloc | Prérequis vérifiés | Écran cible |
|---|---|---|
| Plateforme | bibliothèques et questionnaires publiés ; règle TVA datée active ; plans, crédits, Boxes publiés ; politiques de contrats et commissions actives ; prestataire de signature configuré ; modèles de notification FR/AR actifs ; au moins un Super Admin avec MFA | Business › Bibliothèques, Finance, Abonnements, Administration |
| Franchise | candidature validée ; contrat signé ; règle de partage active (IT 50/50 Hatim/NEOXA ; autres 50/25/25) | Entreprises › Franchisés |
| Réseau | invitations envoyées aux sous-traitants et clients | Entreprises |
| Inscriptions | organisations inscrites par rôle | Entreprises |
| Acteurs confirmés | conformité clients décidée ; sous-traitants qualifiés | Entreprises › Clients / Sous-traitants |

Chaque ligne : état (fait / manquant / bloquant), raison en langage métier, bouton « Régler ». Barre « N réglages sur M ». Remplace le bandeau « film 1→11 » sur toutes les pages.

## 2. Accueil détaillé (exploitation)

| Zone | Contenu | Règles |
|---|---|---|
| A. Bande d'état | état global NORMAL / ACTION_REQUIRED / SLA_BREACH / EXCEPTION (§18), rôle connecté, date | une ligne, couleur + texte (jamais couleur seule) |
| B. À traiter aujourd'hui | file unifiée `admin_priority_items` : validations, conformité, litiges, factures/paiements à approuver, exceptions (MAT-FUNC-066), documents expirants, pools, risk flags (MAT-FUNC-068), tâches hors délai | tri gravité puis `due_at` ; colonnes : type, ressource, depuis, échéance, bloquant, responsable, action ; filtres « Bloquants / Délai dépassé / À moi / Non attribués » ; 10 lignes + « Voir tout » |
| C. Compteurs (§18) | délais dépassés, en retard, documents < 30 j, alertes pools, fins d'essai, risk flags à revoir | 6 max, cliquables vers la file filtrée, tendance vs semaine précédente |
| D. Santé du business | encaissé du mois, impayés, commissions à verser ; franchisés actifs, sous-traitants qualifiés, clients validés ; demandes, devis signés, missions en cours, litiges ouverts | montants en unités mineures formatés ; « mis à jour il y a X min » |
| E. Matrice franchises (§13) | score, 6 sous-scores, clients, revenu, qualité, SLA, alertes | tri par alerte ; lien fiche franchisé |
| F. Raccourcis | 4 actions fréquentes selon le rôle | aucun raccourci vers une action interdite au rôle |

### 2.1 Accueil par rôle (§18)

| Rôle | File B filtrée sur | Zones D/E visibles |
|---|---|---|
| SUPER_ADMIN / MATRICIA_ADMIN | tout | toutes ; bascule de vue par rôle |
| Compliance | conformité, qualification, documents | réseau |
| Finance | factures, paiements, avoirs, impayés, commissions | argent, franchises (financier) |
| Dispute Manager | litiges, exceptions de mission | activité |
| Library Manager | revues et publications catalogue | aucune donnée financière |
| Support | tickets, assistance | activité |
| Auditeur lecture seule | tout, sans bouton d'action | toutes, lecture |

Règle : un admin financier ne peut pas modifier un questionnaire ; un expert bibliothèque ne peut pas modifier une facture — appliqué côté serveur, l'UI ne fait que masquer.

## 3. Navigation (§22.1, à l'identique)

| Rubrique | Entrées | Routes actuelles réutilisées |
|---|---|---|
| Vue générale | Dashboard exécutif, À traiter aujourd'hui, Exceptions, Prêt à lancer | `/administration`, `command-center`, `operations`, `preparation` |
| Entreprises | Clients, Sous-traitants, Franchisés | `entreprises`, `clients`, `providers`, `conformite-clients`, `revues-capacites`, `candidatures-franchise`, `gouvernance-franchise`, `relances-franchise`, `invitations-reseau`, `fusion-organisations` |
| Business | Bibliothèques, Questionnaires, Diagnostics, Opportunités, Demandes/RFQ, Devis, Contrats, Missions, Litiges | `catalogue/*`, `questionnaires/analytique`, `[space]` (parcours dossier), `politiques-contrats`, `signatures` |
| Abonnements | Plans, Avantages, Boxes, Crédits, Promotions, Consommations | `finance/abonnements`, `finance/offres`, `finance/credits`, `avantages/*`, `incitations` |
| Achats groupés | Opportunités volume, Négociations, Contrats-cadres, Pools, Capacités | `achats-groupes` |
| Finance | Abonnements, Commissions, Factures, Paiements, Avoirs, Impayés, Franchises, P&L bibliothèques | `finance/*`, `facturation-clients`, `approbations-finance`, `fiscalite-maroc`, `classification-fiscale` |
| Administration | Utilisateurs, Permissions, Notifications, Audit, Configuration, Outils experts (replié) | `utilisateurs/*`, `notifications/modeles`, `configuration`, `confidentialite/*`, `anti-abus`, `clonage`, `marketing-autopilot`, `export` |

- Badge « à traiter » par rubrique.
- Un seul niveau de sous-menu + fil d'Ariane ; suppression du bandeau d'étapes et des onglets redondants.
- Recherche globale (Ctrl+K) : organisation, utilisateur, facture, mission, devis.
- Doublons fusionnés : `support` + `assistance` → Support ; `command-center` + `operations` → À traiter aujourd'hui ; `entreprises`/`clients`/`providers` → fiche organisation unique ; `v4-1` et `parcours` retirés du menu.
- Anciennes URL : redirection permanente vers la nouvelle entrée (table de redirections testée).

## 4. Fiche organisation unique

Onglets : Identité & conformité · Rôles (client / sous-traitant / franchisé) · Dossiers en cours · Argent · Documents · Utilisateurs · Historique d'audit.
Actions (valider, demander un complément, archiver, fusionner) dans une fenêtre de décision avec motif obligatoire, double validation selon seuil, MFA au moment du clic.

## 5. Écrans exigés à rendre visibles ou à créer

| Écran (§18) | État actuel | Travail |
|---|---|---|
| ADM-021 Demandes/RFQ, ADM-024 Contrats, ADM-025 Missions, ADM-026 Litiges | servis par `[space]` (parcours dossier), absents du menu | listes admin filtrables + entrée de menu |
| ADM-038 Exceptions | partiel dans le centre de pilotage | liste dédiée, revue humaine obligatoire |
| ADM-039 Risk flags | `anti-abus` = réglages | file de revue, jamais de sanction automatique |
| ADM-040 Audit | absent comme écran | recherche dans `audit_logs` (lecture seule) |
| Impayés, Avoirs | absents | listes Finance depuis le ledger (lecture, actions via workflows existants) |
| P&L bibliothèques (§22.4) | absent | revenus, commissions, crédits, coûts, remboursements, avoirs, marge, bénéfice distribuable, distributions ; IT 50 % Hatim / 50 % NEOXA / 0 % Asma ; autres 50/25/25 |

Toute donnée affichée vient d'une requête serveur sous RLS ; aucune nouvelle mutation financière hors workflows audités et Event Outbox existants.

## 6. Règles transverses

- Langage métier FR/AR, glossaire de `technical-labels.ts`, aucun code technique.
- Données de test et organisations archivées exclues (`selectAdminOrganizations`).
- États : chargement, vide réel (« aucun dossier »), erreur explicite (`AdminAccessIssue`).
- 360 px : bande d'état, file en cartes, compteurs 2 colonnes. RTL natif, pas de texte latin brut en AR.
- Accessibilité : navigation clavier, libellés, contraste AA, régions focusables, axe sans violation.
- Invariants §22.3 intacts : facture émise non éditable, ledger immuable, motif + audit, partages économiques indépendants des permissions.

## 7. Découpage en lots

| Lot | Contenu | Dépendances |
|---|---|---|
| 0. Maquette | maquette cliquable des deux modes de l'accueil, menu §22.1, fiche organisation ; validation utilisateur | aucune |
| 1. Structure | menu §22.1 + badges, accueil (A–F), checklist « Prêt à lancer ? », suppression du film, redirections, fusion des doublons, accueil par rôle | lot 0 validé |
| 2. Fiche organisation | fiche unique à onglets, fenêtre de décision | lot 1 |
| 3. Écrans manquants | Demandes, Contrats, Missions, Litiges (menu), Exceptions, Risk flags, Audit, Impayés, Avoirs, P&L bibliothèques | lot 1 ; données existantes ; migrations éventuelles avec RLS + pgTAP |
| 4. Recherche et mesure | Ctrl+K, temps de traitement, dépassements hebdomadaires | lot 1 |
| 5. Validation | test réel 5 tâches chronométrées, audit indépendant qualité/sécurité, PROJECT_STATE | lots 1–4 |

## 8. Critères d'acceptation et tests

- Unitaires : calcul de l'état global, tri de la file (gravité puis échéance), checklist de lancement, filtrage par rôle, table de redirections, formatage des montants.
- Intégration / SQL-RLS (pgTAP) : chaque rôle ne lit que son périmètre ; aucune fuite inter-organisation ; Library Manager sans accès facture ; Finance sans écriture questionnaire.
- E2E : 5 tâches type en ≤ 3 clics ; bascule mise en place → exploitation ; redirections des anciennes URL.
- Visuel + axe : `VISUAL_MATRIX_SPACES=admin VISUAL_MATRIX_AXE=1 VISUAL_MATRIX_LINK_PROBE=1` FR/AR 360/1280 + matrice dynamique, 0 défaut.
- Gates : typecheck, lint, tests verts ; aucun TODO, bouton inactif ou écran vide.
