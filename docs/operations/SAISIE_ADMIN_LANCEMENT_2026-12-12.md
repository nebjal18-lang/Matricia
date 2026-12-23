# Saisie en administration pour le lancement

Date : 2026-12-12. À exécuter **par l'utilisateur dans l'administration de production**. Aucun agent n'écrit en production.

Les valeurs viennent de `docs/decisions/DECISIONS_LANCEMENT_MAROC_2026-12-12.md`. Elles sont des valeurs de départ : toutes passent par des versions administrables.

## Pourquoi ce guide

Plusieurs constats de l'audit du 2026-12-08 ne sont pas des défauts de code : le code lit des données approuvées en administration, et ces données manquent.

| Constat | Ce que fait le code | Ce qui manque |
|---|---|---|
| N5 : mentions légales « Matricia Exemple SARL (identité fictive) » | `resolveLegalPublication` utilise la configuration `COMPANY` approuvée, puis les variables d'environnement, puis l'exemple fictif champ par champ | Une configuration `COMPANY` approuvée et complète |
| B5 / U6 : `/fr/abonnements` sans prix | `loadPublicSubscriptionPlans` n'affiche que les offres publiées | Des offres proposées puis approuvées par un second administrateur |
| U5 : contact sans coordonnées | La page contact affiche désormais e-mail, téléphone, adresse et lien WhatsApp **issus de la configuration `COMPANY` approuvée** | Les champs `supportEmail`, `supportPhone`, `address`, `city` |
| G1 : commission non payable | La facture mentionne le RIB si configuré | Le RIB de Matricia |

## 1. Identité de l'entreprise

Administration › Configuration › **Votre entreprise** (section `COMPANY`). Remplir, puis faire approuver par le second gouverneur.

| Champ | Contenu à saisir |
|---|---|
| Raison sociale (`legalName`) | Dénomination exacte au registre du commerce |
| Nom commercial (`displayName`) | `Matricia` |
| ICE, RC, identifiant fiscal | Numéros officiels |
| Forme juridique et capital (`legalForm`) | Par exemple « SARL au capital de … MAD » (valeur réelle) |
| Adresse, ville, pays | Adresse du siège, pays `MA` |
| Monnaie | `MAD` |
| E-mail de contact (`supportEmail`) | Adresse monitorée tous les jours |
| Téléphone de contact (`supportPhone`) | Numéro marocain : `+212 6…`, `0612345678` ou `+212 5…`. Un numéro marocain complet active les liens « appeler » et « WhatsApp » sur la page contact. Un numéro étranger s'affiche sans lien. |
| Responsable de publication | Nom de la personne |
| Hébergeur (`hostName`, `hostAddress`) | Hébergeur réel du service |
| E-mail données personnelles (`privacyEmail`) | Adresse dédiée (sinon l'e-mail de contact) |
| Durées de conservation FR et AR | Selon la politique validée par le juridique |
| Référence d'approbation des conditions | Référence du document validé |
| Langue par défaut, fuseau horaire | `fr`, `Africa/Casablanca` |

Résultat attendu : les mentions légales n'affichent plus « identité fictive ». Contrôle : ouvrir `/fr/mentions-legales` et `/ar/mentions-legales`, et `/fr/contact`.

## 2. Offres d'abonnement

Administration › Finance › Abonnements : proposer chaque offre, puis la faire approuver par un second administrateur (double validation).

Le schéma limite les codes de plan à `PREMIUM`, `GOLD` et `PLATINUM`. Le niveau gratuit « Découverte » **n'est pas un plan** : il s'obtient par un jeu d'autorisations de base, à développer (voir le plan de correction, tâche 6.3).

| Code | Nom public | Prix HT mensuel (MAD) | Prix HT annuel (MAD) |
|---|---|---|---|
| `PREMIUM` | Premium | 490 | 4 900 |
| `GOLD` | Gold | 1 290 | 12 900 |
| `PLATINUM` | Platinum | à partir de 3 500, sur devis | sur devis |

Règles de saisie :
- Montants en **unités mineures** dans les formulaires qui l'exigent (par exemple 490,00 MAD = `49000`).
- Ne pas saisir de crédits mensuels ni de Box au lancement : ces éléments sont gelés (décision du 2026-12-12).
- Fonctions à cocher par plan, selon le registre de décisions : Premium (consultations illimitées, comparateur, jalons, 1 site, 3 utilisateurs) ; Gold (en plus : approbations, budget annuel, centres de coûts, 3 sites, 10 utilisateurs, prestations récurrentes) ; Platinum (en plus : multi-sites illimité, exports comptables).
- Offre fondateurs (−30 % douze mois pour les 50 premiers clients annuels) : à saisir comme règle versionnée distincte avec date de fin, **seulement si l'écran le permet** ; sinon à appliquer par avoir manuel.
- La TVA est calculée par le moteur fiscal. Ne rien saisir en TTC.

Contrôle : `/fr/abonnements` et `/ar/abonnements` affichent les trois formules avec leurs prix.

## 3. Règle de commission

Administration › Finance › Règle de commission : proposer une nouvelle version.

| Situation | Taux |
|---|---|
| Première mission avec un client | 12 % |
| À partir de la 3ᵉ mission avec le même client ou après 6 mois | 8 % |
| Client invité par le prestataire | 5 % |
| Minimum par mission | 150 DH |

**Condition préalable : validation écrite de Mme Asma.** Le barème et le partage entre associés ne doivent pas être approuvés avant cette validation (constat N3 et `DR-006`).

Attention : le code applique aujourd'hui un taux par version de règle. La dégressivité par nombre de missions avec le même client, le taux « client invité » et le minimum par mission demandent un développement (plan de correction, tâche 2.4). Tant qu'il n'existe pas, saisir **un seul taux de départ de 12 %** et suivre la fidélisation à la main.

## 4. RIB de Matricia

À saisir dans Administration › Configuration, section **Entreprise**, champs « Banque de Matricia », « Titulaire du compte bancaire », « RIB (24 chiffres) » et « IBAN » (facultatif). La saisie passe par la double validation de la configuration : une personne propose, une autre approuve, avec audit et version. L'écran refuse un RIB qui n'a pas 24 chiffres, un IBAN dont la somme de contrôle est fausse ou qui ne se termine pas par le RIB, et un RIB sans banque ni titulaire. Le format ne prouve pas que le compte existe : l'équipe finance compare avec le relevé d'identité bancaire de la banque avant d'approuver.

Une fois la version approuvée, les prestataires voient ces coordonnées dans Facturation (Factures Matricia, Commissions, Échéancier), avec la règle de référence : **le numéro de facture**. Tant qu'aucune version n'est approuvée, l'écran le dit au lieu d'afficher une valeur.

Les PDF de factures déjà émis ne changent jamais : le RIB n'y figure pas, car leur identité d'émetteur est figée par la politique de facturation approuvée. Changer de RIB demande donc une nouvelle version approuvée, et tout changement de compte se confirme par un second canal avec la banque (risque de fraude au changement de RIB).

## 5. Mandat de la franchise IT

Créer le mandat de Hatim Ahmitech : bibliothèque `IT`, droit d'entrée nul, partage 50 % Hatim Ahmitech / 50 % Jalil-NEOXA, 0 % Mme Asma. À faire **avant le premier relevé IT**.

## 6. Avant l'ouverture publique

1. Appliquer la liste des migrations fournie par l'équipe technique (rien ne s'applique tout seul).
2. Exécuter en lecture seule `docs/operations/LECTURE_SEULE_CRLF_FONCTIONS_PROD_2026-12-08.sql` (branche `feat/ux-all-pages-audit`) et communiquer le résultat.
3. Vérifier que `MATRICIA_DEMO_ACCESS_ENABLED` et `MATRICIA_DEMO_PRODUCTION_ACCESS_ENABLED` sont **vides** en production.
4. Purger les données démo après une sauvegarde, avec une confirmation explicite.
