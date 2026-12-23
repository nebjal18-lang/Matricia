# Scénario de test complet — recette manuelle locale

Ce scénario suit une affaire du début à la fin : un client exprime un besoin, des sous-traitants répondent, le client choisit, la mission se déroule, la livraison est acceptée, puis l'administration et la franchise pilotent le réseau. Il fournit toutes les données à saisir.

Il se joue **uniquement en local** (base Docker, e-mails de test). Aucune donnée réelle, aucun environnement de production, aucun mot de passe écrit dans ce document : les connexions se font par code à 6 chiffres reçu par e-mail.

## 0. Préparation

| Élément | Valeur |
|---|---|
| Docker | Démarré, conteneurs `supabase_*_Matricia` actifs (`supabase status` doit répondre) |
| Application | Entrée `web` de `.claude/launch.json` (port 5173), adresse `http://localhost:5173/fr` |
| Boîte e-mail de test | Interface e-mail locale Supabase, `http://127.0.0.1:54324` : tous les e-mails (code de connexion, invitations) y arrivent |
| Catalogue | Bibliothèques IT, ACC et COM publiées (sinon : `corepack pnpm --use-node-version=22.23.5 exec node scripts/catalog-import/import-baseline.ts --local --library IT --commit`, puis `scripts/local-catalog-publish.mjs --library IT`) |
| Navigateurs | Une fenêtre normale par acteur, ou une fenêtre privée par acteur, pour garder quatre sessions séparées |
| Langues | Refaire les étapes clés en arabe (`/ar`) : le texte doit s'afficher de droite à gauche |
| Largeurs | Refaire les étapes clés à 360 px de large |

Acteurs et adresses à utiliser (domaine `example.invalid`, jamais livré) :

| Acteur | Adresse | Rôle |
|---|---|---|
| Client | `client.test1@example.invalid` | Société cliente |
| Sous-traitant A | `soustraitant.a@example.invalid` | Répond avec le meilleur devis |
| Sous-traitant B | `soustraitant.b@example.invalid` | Répond avec un devis plus cher |
| Candidat franchise | `franchise.it@example.invalid` | Candidat franchise IT |
| Administrateur | Compte administrateur local existant, avec MFA | Revues, finance, gouvernance |

Création d'un compte : `/fr/inscription`, saisir l'adresse, relever le code à 6 chiffres dans la boîte e-mail de test, le saisir, puis choisir un mot de passe personnel de test. Ne le notez dans aucun fichier du dépôt.

## 1. Client — profil société

Page : `/fr/client/onboarding`. Le formulaire est en 5 étapes (Suivant jusqu'à la fin).

| Champ | Valeur |
|---|---|
| Forme juridique | SARL — société à responsabilité limitée |
| Date de création | 2020-01-01 |
| Activité | Distribution de matériel de bureau et services associés |
| Secteur | Commerce et distribution |
| Effectif | 12 |
| Ville d'immatriculation | Casablanca |
| Adresse | 12 rue des Tests, quartier Maarif |
| Code postal | 20000 |
| Téléphone | 0600000000 |
| E-mail de contact | `client.test1@example.invalid` |
| Représentant : prénom, nom | Samira, Alami |
| Fonction | Gérant |
| E-mail, téléphone du représentant | `client.test1@example.invalid`, 0600000001 |
| Pouvoir ou mandat | Procuration signée |
| ICE | 15 chiffres, par exemple `001234567000089` |
| Identifiant fiscal (IF) | 8 chiffres, par exemple `12345678` |
| Registre de commerce (RC) | `RC-CAS-123456` |
| Cases à cocher | Exactitude des informations confirmée ; représentation autorisée |

Attendu : enregistrement sans erreur, champs invalides signalés avec leur message, saisie conservée en cas d'erreur, aide visible sous chaque champ critique.

Contrôles négatifs : laisser la forme juridique vide ; saisir un ICE de 5 chiffres ; fermer la page puis revenir : les valeurs saisies reviennent.

## 2. Sous-traitants A et B — profil, qualification, devis

Page : `/fr/sous-traitant/identite`. Mêmes champs que le client, avec ces valeurs.

| Champ | Sous-traitant A | Sous-traitant B |
|---|---|---|
| Forme juridique | SARL | SARL AU — associé unique |
| Activité | Maintenance informatique et infogérance | Support informatique et dépannage |
| Secteur | Technologies et services numériques | Technologies et services numériques |
| Effectif | 4 | 2 |
| Ville | Casablanca | Rabat |
| Représentant | Youssef Benali, Gérant | Nadia Chraibi, Gérante |
| Pouvoir ou mandat | Procuration signée | Procuration signée |
| ICE / IF / RC | Valeurs fictives distinctes de celles du client | Valeurs fictives distinctes |

Qualification : `/fr/sous-traitant/qualification`. Déposer quatre pièces de test au format PDF (extrait d'immatriculation, attestation fiscale, attestation de régularité sociale, contrat de partenariat). Utiliser de petits PDF fictifs marqués « TEST — NON OFFICIEL ». Attendu : chaque pièce passe de « analyse en cours » à « vérifiée » (analyse antivirus).

Contrôles négatifs : un fichier `.exe` renommé en `.pdf` doit être refusé ; un fichier trop lourd doit être refusé avec un message clair.

## 3. Client — demande de service

Page : `/fr/client/demandes/nouvelle`.

| Champ | Valeur |
|---|---|
| Bibliothèque | IT |
| Service | Maintenance informatique (choisir un service de la bibliothèque IT) |
| Besoin | Maintenance mensuelle de 15 postes, sauvegarde et support à distance pendant 12 mois |
| Urgence | Normale |
| Budget indicatif | 18 000 MAD HT |
| Réponses du questionnaire | Répondre à toutes les questions obligatoires ; une réponse réaliste suffit |

Attendu : la demande apparaît dans `/fr/client/demandes` ; la consultation est envoyée aux sous-traitants qualifiés.

## 4. Sous-traitants — réponse par devis

Page : `/fr/sous-traitant/consultations` puis ouvrir la consultation, puis `/fr/sous-traitant/devis/nouveau`. Le devis est en 4 étapes.

| Champ | Sous-traitant A | Sous-traitant B |
|---|---|---|
| Solution proposée | Maintenance préventive mensuelle, supervision à distance, sauvegarde quotidienne | Maintenance à la demande avec visite trimestrielle |
| Livrables | Rapport mensuel, plan de sauvegarde, inventaire du parc | Rapport trimestriel |
| Garantie | 12 mois, intervention sous 4 heures ouvrées | 6 mois, intervention sous 24 heures |
| Corrections | Reprise sans frais sous 5 jours si non conforme | Reprise facturée au-delà de 2 heures |
| Début proposé | Dans 7 jours | Dans 14 jours |
| Durée | 365 jours | 365 jours |
| Validité du devis | 30 jours | 30 jours |
| Montant HT | 16 800 MAD | 19 500 MAD |
| TVA | Selon le moteur fiscal affiché, ne rien forcer | Idem |

Contrôles négatifs : envoyer le devis avec un champ obligatoire vide (le message doit nommer le champ) ; une durée de 0 jour ; une validité dans le passé.

Attendu : le devis passe à « soumis » ; il n'est plus modifiable sans révision ; le sous-traitant B ne voit jamais le devis du A.

## 5. Client — comparer et accepter une offre

Pages : `/fr/client/demandes/[demande]/offres`, `/comparaison`, puis le détail d'une offre.

1. Comparer les deux offres : prix, délai, garantie, notes de réputation.
2. Ouvrir l'offre A, lire le détail, accepter.
3. Vérifier que l'offre B passe à « non retenue » et qu'un contrat est créé dans `/fr/client/contrats`.

Contrôles négatifs : tenter d'accepter deux fois ; ouvrir l'offre d'une autre demande avec une URL modifiée (accès refusé).

## 6. Mission — exécution, livraison, acceptation

Côté sous-traitant A : `/fr/sous-traitant/missions` → ouvrir la mission → jalon « Soumettre le jalon au client » → déposer une preuve de livraison (PDF de test) → « Opération enregistrée et auditée ».

Côté client : `/fr/client/missions` → ouvrir la mission → attendre la fin de l'analyse de sécurité de la preuve (le message « La décision sera disponible lorsque toutes les preuves auront terminé leur analyse » disparaît) → « Décider le livrable » → accepter, puis valider le jalon.

Contrôles négatifs : refuser un livrable avec un motif ; vérifier l'historique et l'audit ; un autre client ne doit jamais voir cette mission.

## 7. Litige (à faire sur une seconde mission)

Prérequis du formulaire : une mission avec obligations, une politique de litige figée dans le contrat, et au moins une pièce vérifiée dans le coffre (`/fr/client/documents`).

Page : `/fr/client/litiges/nouveau`.

| Champ | Valeur |
|---|---|
| Mission, obligation | Première mission, première obligation |
| Urgence | Standard |
| Description | Le rapport mensuel n'a pas été livré à la date convenue malgré deux relances écrites |
| Exposé des preuves | Deux e-mails de relance joints en pièces |
| Pièces | Cocher la pièce vérifiée |
| Visibilité | Visible des deux parties |
| Case de confirmation | Cochée |

Ensuite : le sous-traitant répond dans `/fr/sous-traitant/litiges/[dossier]` ; l'administration traite le dossier ; le client constate la décision.

## 8. Franchise IT — candidature, revue, mandat

1. Candidat : `/fr/franchise/candidature`. Saisir une adresse `franchise.it@example.invalid`, un territoire libre, le domaine « IT — Informatique, cybersécurité et data », le profil société (mêmes champs qu'au point 1).
2. Administrateur : `/fr/administration/candidatures-franchise` → ouvrir la candidature → « Passer en revue société » (motif : « Revue société complète du candidat ») → « Demander les pièces » (motif : « Pièces justificatives demandées ») → « Proposer le mandat » (durée 24 mois, motif : « Proposition du mandat IT »).
3. Vérifier la règle IT : droit d'entrée nul et exonéré ; partage 50 % Hatim Ahmitech, 50 % Jalil-NEOXA, 0 % Mme Asma-Matricia.
4. Double validation : un **second** administrateur ouvre la même candidature, section « Approbation centrale du mandat », saisit le motif « Approbation indépendante du mandat IT » et clique « Approuver le mandat ». Le premier administrateur ne peut pas approuver sa propre proposition.
5. Activation : le candidat se connecte avec un niveau de sécurité renforcé (MFA), ouvre le lien d'invitation reçu, saisit le code d'invitation privé, confirme le mode démo non contractuel, puis valide. Il arrive ensuite sur `/fr/franchise/accueil`.
6. Franchise : inviter un client (`/fr/franchise/clients/inviter`) et un sous-traitant (`/fr/franchise/fournisseurs/inviter`) ; ouvrir l'e-mail d'invitation dans la boîte de test et l'accepter.

## 9. Franchise — règles et validations

Pages : `/fr/franchise/regles/nouvelle`, `/fr/franchise/validations`, `/fr/franchise/questionnaires/nouveau`.

Créer une règle, la soumettre ; l'administration la valide ou la refuse ; la franchise voit le résultat dans `/fr/franchise/validations`. Vérifier qu'une règle refusée n'est jamais appliquée.

## 10. Administration — finance et gouvernance

| Écran | Action à tester | Attendu |
|---|---|---|
| `/fr/administration/finance/regle-commission` | Proposer une nouvelle version (taux de 20 %, taux client invité 10 %, motif de 10 caractères au moins) | Message « Nouvelle version proposée » ; la version apparaît dans l'historique en attente |
| Même écran | Approuver avec un second compte administrateur | Une version ne peut pas être validée par la personne qui l'a proposée |
| `/fr/administration/finance/offres` | Créer ou modifier une offre d'abonnement | Versionnée, visible dans l'historique |
| `/fr/administration/finance/abonnements` | Consulter les cycles et leur statut | Montants en unités mineures, jamais de décimales flottantes |
| `/fr/administration/finance/avoirs` | Émettre un avoir sur une facture de test | Écriture immuable ; le solde se déduit du registre |
| `/fr/administration/entreprises/nouvelle` | Créer une entreprise | Apparaît dans la liste, audit présent |
| `/fr/administration/audit` | Chercher les actions faites dans ce scénario | Chaque action sensible laisse une ligne d'audit |

## 11. Contrôles transversaux à chaque étape

- Aucun écran vide, aucun bouton inactif sans explication, aucun texte `TODO` ou provisoire.
- Arabe : texte complet, sens de lecture de droite à gauche, aucun texte français résiduel.
- 360 px : aucun défilement horizontal, tous les boutons accessibles.
- Clavier seul : on atteint et on active chaque contrôle ; le focus est visible.
- Isolation : un compte d'une autre organisation ne voit rien de ce scénario.
- Se déconnecter puis revenir à une URL privée : retour à la connexion.

## 12. Ce que la suite automatique prouve déjà, et ce qui reste manuel

Prouvé par la suite E2E locale (100 tests, plus le cycle franchise) : rendu, accessibilité, FR et AR, 360 px de toutes les pages, livraison avec acceptation par le client, soumission de devis, cycle franchise IT.

À faire à la main avec ce scénario : litiges, comparaison et acceptation d'offre, règles et validations franchise, finance admin, paiements et commissions réels, franchises ACC et COM.

Les valeurs des points 3, 4, 7 et 9 sont des valeurs de test plausibles : si un écran en exige un format précis, suivre le message affiché et noter l'écart comme anomalie de documentation.
