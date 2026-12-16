# Matricia — analyse stratégique et commerciale pour le marché marocain

Date : 2026-12-12. Document d'analyse, sans valeur de décision. Les prix proposés sont des hypothèses à tester ; les points juridiques sont à valider par un avocat et un fiscaliste marocains avant toute décision.

Sources internes lues : Gold Master V4 FINAL (décisions métier §4, fonctions `MAT-FUNC-001` à `068`, finance sous-traitant §20, bibliothèques §23.3), `docs/audits/AUDIT_MISE_EN_PRODUCTION_2026-12-08.md`, `docs/DECISIONS_REQUIRED.md`, `docs/progress/PROJECT_STATE.md`, migrations de facturation. Sources externes : presse économique marocaine, sites d'éditeurs et de cabinets (liste en fin de document). Aucune étude de marché marocaine dédiée n'a été trouvée dans le dépôt.

---

## 1. Ce qu'est Matricia, en une phrase

Une plateforme qui fait passer une PME marocaine du **diagnostic** de ses besoins (10 domaines : IT, communication, comptabilité, juridique, RH, assurance, achats/logistique, BTP, QHSE, commercial) à la **consultation structurée** de sous-traitants vérifiés (cible : 10 devis comparables), puis au **contrat, aux jalons, à la réception et à la facturation**, avec un réseau de **franchisés par domaine** qui animent chaque bibliothèque.

Trois flux d'argent distincts (Gold Master §20.1) :
- abonnement client → Matricia ;
- prestation client → sous-traitant (Matricia ne touche pas cet argent) ;
- commission et pénalités sous-traitant → Matricia.

---

## 2. Verdict : est-ce que ça peut marcher ?

**Telle qu'elle est conçue aujourd'hui : non, pas au lancement.** Recentrée : **oui, c'est plausible**, parce que le problème traité est réel et que le contexte réglementaire marocain de 2025-2026 crée une urgence chez les PME.

### Pourquoi l'idée tient
1. **Le besoin existe.** Les PME marocaines achètent des services à des prestataires très fragmentés : 86 % des entreprises déclarantes ont moins de 10 salariés, 94 % font moins de 10 MDH de chiffre d'affaires. Trouver, comparer et contrôler un prestataire fiable coûte du temps et du risque.
2. **La réglementation pousse vers ce que Matricia sait faire** : facture électronique obligatoire à partir de 2026, délais de paiement sanctionnés (loi 69-21), retenue à la source sur les auto-entrepreneurs, 30 % de la commande publique réservée aux TPME, signature électronique encadrée (loi 43-20). Chacune de ces règles exige des documents propres, des preuves et un suivi — le cœur de Matricia.
3. **La concurrence locale est faible et verticale** : Khdemti et Mouhimatech (freelances), Altezia (IT), Tachrone.ma (BTP). Aucune ne combine diagnostic, consultation comparée, contrat et conformité.
4. **Le socle technique est sérieux** : RLS sur toutes les tables, montants sans `float`, ledgers immuables, facturation mensuelle automatique, FR/AR natif.

### Pourquoi, en l'état, ça échouerait
1. **Trop large** : 10 bibliothèques, 4 espaces, 68 fonctions, alors qu'aucune n'est prouvée de bout en bout (`PROJECT_STATE.md` : 57 `PARTIAL_EXECUTED`, 11 `REVIEW_REQUIRED`).
2. **Le cycle d'argent n'est pas fermé** : les commissions ne peuvent pas être encaissées (constat G1), elles n'alimentent pas le P&L franchise (G2), aucun RIB Matricia n'est configuré, aucun prix d'abonnement n'est publié (DR-002).
3. **L'abonnement client est obligatoire après 30 jours** sans prix connu, sur un marché de TPE fragiles (dissolutions en hausse) : la conversion sera faible.
4. **Commission de 20 %** sur le prix HT du sous-traitant : au-dessus des références (Malt 10 % puis 5 %, 2 % sur client apporté ; Upwork 0 à 15 %). Sur des domaines à faible marge (BTP, logistique), elle est irréaliste et pousse à contourner la plateforme.
5. **Partage entre associés non validé** (règle V2, DR-006) : impossible de recruter des franchisés avec un revenu démontrable.

---

## 3. Analyse des 68 fonctions V1

Classement selon la valeur commerciale au lancement. « Garder » = nécessaire pour vendre ; « Vendre » = argument différenciant à mettre en avant ; « Interne » = sert l'exploitation ; « Geler » = à masquer au lancement, sans supprimer le code.

| Catégorie | Fonctions | Commentaire |
|---|---|---|
| **Garder — cœur du parcours** | 001 Passeport unique, 006 Actions requises, 007 Inbox, 008 Assistant création besoin, 013 Comparateur devis, 014 Complétude devis, 018 Matching, 020 Capacité, 021 Calendrier, 022 Jalons, 023 Preuves, 025 Réception objective, 026 Avenant, 027 Versionnage, 028 Coffre-fort, 029 Expirations, 030 Centre financier, 032 Rapprochement paiements, 054 Mobile, 055 Autosave, 057 Préremplissage, 059 FR/AR, 061 Accessibilité, 063 Préférences notifications, 066 Moteur d'exceptions, 067 Protection contournement | Sans elles, pas de consultation ni de mission. Priorité : les rendre fiables plutôt que d'en ajouter. |
| **Vendre — différenciants** | 002 Santé globale, 005 Diagnostic continu, 009 Solutions multiples, 015 Feedback non retenus, 016 Réputation, 017 Badges, 019 Rotation équitable, 024 Checklists, 050 Prestations récurrentes, 051 Multi-sites, 052 Approbations, 053 Centres de coûts, 012 Budget annuel, 011 Mode projet | Ce sont les arguments face à WhatsApp, à l'annuaire ou au bouche-à-oreille. 051, 052, 053, 012 et 011 justifient un plan payant « entreprise ». |
| **Interne — exploitation et franchise** | 036 CRM franchisé, 037 Pipeline, 038 Relances, 039 Modèles communication, 040 Bibliothèque modèles, 041 IA qualité questionnaires, 042 Doublons, 043 Simulation, 044 Analyse abandons, 064 Résumé franchisé, 065 Résumé admin, 068 Détection abus | Utiles, invisibles du client. À ne pas mettre dans le discours commercial. |
| **Geler au lancement** | 003 Assistant IA, 004 Détection proactive, 010 Bundles, 031 Prévision commissions, 033 Wallet crédits, 034 Récompenses, 045 Benchmark anonymisé, 046 Historique, 047 ROI, 048 Favoris, 049 Commander similaire, 056 Progression, 058 Aide contextuelle, 060 Langage simplifié, 062 Centre économies | Soit elles demandent un volume de données qui n'existera pas avant des mois (045, 046, 047, 062), soit elles compliquent l'offre (033, 034, 010), soit elles ajoutent un coût et un risque (003). 035 Parrainage est l'exception : à garder simple pour le canal experts-comptables (§7). |

**Les crédits et les Boxes (033, 034, §12 du Gold Master)** sont le point le plus difficile à vendre : trois types de crédits avec durées différentes, Boxes personnalisables par plan. Recommandation : les sortir de l'offre publique au lancement et vendre des plans simples (§5).

---

## 4. Le contexte marocain qui compte

| Fait | Chiffre ou règle | Conséquence pour Matricia |
|---|---|---|
| Tissu d'entreprises | ~380 000 personnes morales actives ; 94 % < 10 MDH de CA ; 86 % < 10 salariés ; Casablanca-Settat ~38 % | Cibler d'abord les PME de 10 à 200 salariés à Casablanca-Settat, qui ont un budget services. Les TPE sont nombreuses mais fragiles. |
| Moyens de paiement | Virement ~45 %, carte ~34 % des paiements selon Bank Al-Maghrib (via presse) ; 42 % des entreprises encore 100 % cash selon Hespress ; paiement mobile ~10 % d'activation | Le virement doit être la voie principale. Garder la déclaration de paiement hors ligne avec justificatif. |
| Facture électronique | Obligation annoncée pour 2026 ; validation préalable (« clearance ») par la DGI ; format UBL/XML ; API REST, portail TPE, opérateurs agréés plus tard ; décret d'application non publié selon les sources lues | Aucune référence UBL trouvée dans le code : à prévoir. Gros argument commercial si Matricia rend ses utilisateurs prêts. |
| Délais de paiement (loi 69-21) | 60 jours par défaut, jusqu'à 120 jours par accord écrit ; amendes depuis le 1ᵉʳ janvier 2025 ; déclaration des délais à la DGI | Matricia peut suivre et prouver les délais de chaque mission, et produire l'état à déclarer. |
| Auto-entrepreneurs | Retenue à la source de 30 % sur la part du CA au-delà de 80 000 DH avec un même client, opérée par le client | Aucune référence `auto-entrepreneur` dans le code. Suivre le cumul par client et alerter : différenciant. |
| Commande publique (décret 2-22-431) | 30 % du montant prévisionnel annuel réservé aux TPME, startups, coopératives et auto-entrepreneurs ; sous-traitance à favoriser vers les PME marocaines | Positionner le « Passeport Matricia » comme dossier fournisseur prêt pour les marchés publics. |
| Signature électronique (loi 43-20) | Signature qualifiée seulement par un prestataire agréé par la DGSSI (ex. Barid e-Sign selon la presse) | DR-001 a retenu Yousign en sandbox. Vérifier son statut d'agrément au Maroc ; sinon prévoir un prestataire agréé pour les contrats qui exigent une signature qualifiée. |
| Services de paiement (loi 103-12) | Offrir des services de paiement exige un agrément Bank Al-Maghrib | Matricia ne doit pas encaisser l'argent des missions pour le compte des sous-traitants sans passer par un établissement agréé. |
| Franchise | Pas de loi spécifique ; droit commun (DOC), loi 06-99 sur la concurrence pour les exclusivités ; pas d'obligation de document précontractuel | Liberté contractuelle, mais aussi risque de litige. Fournir volontairement un document d'information précontractuelle. |
| Aides publiques | Dispositif TPME de la Charte de l'investissement (projets de 1 à 50 MDH, primes cumulées jusqu'à 30 %) ; PACTE TPME 2026-2030 ; DigiTPME (plus de 1 200 TPME visées dès 2026) | Canal de distribution et missions d'entrée (montage de dossier de prime, digitalisation). |
| Canal de communication | WhatsApp utilisé par ~75 % des Marocains, 95 % d'entre eux chaque jour | Les notifications Matricia passent par e-mail. Ajouter WhatsApp Business pour les relances et les alertes de demande. |

---

## 5. Combien faire payer

Les montants ci-dessous sont des **hypothèses de départ**, à tester sur 10 à 20 clients et prestataires avant publication. Ils doivent être saisis comme nouvelles versions de règles dans l'administration (jamais en dur dans le code), avec la TVA calculée par le moteur fiscal.

### Repères de prix observés
- Logiciels de facturation au Maroc : inyad 149 / 249 / 549 DH HT par mois ; Sage 50 environ 1 455 DH HT par an ; Odoo environ 9 USD par utilisateur et par mois.
- Tachrone.ma (BTP) annonce une mise en relation à 3 000 DH par mois pour les entreprises.
- Tarifs journaliers affichés : environ 1 400 à 1 650 DH pour des profils IT ou comptables confirmés sur Malt ; 4 000 à 4 500 DH pour la cybersécurité ; 4 000 à 10 000 DH pour du conseil en transformation digitale.

### Côté client : changer la règle « abonnement obligatoire après 30 jours »

Proposition : un niveau gratuit permanent, puis trois plans. Cela s'écarte du Gold Master (décision §4.5) : **c'est une décision des associés**, à acter par une nouvelle version avant toute mise en œuvre.

| Plan | Prix HT proposé | Contenu | Logique |
|---|---|---|---|
| Découverte | 0 DH | Diagnostic complet, 1 consultation active à la fois, contrat et suivi de mission, coffre-fort limité | Créer la liquidité : chaque consultation gratuite génère une mission, donc une commission. |
| Essentiel (Premium) | 390 à 490 DH / mois, ou 3 900 à 4 900 DH / an | Consultations illimitées, comparateur complet, jalons et réception, 1 site, 3 utilisateurs | Au-dessus d'un logiciel de facturation (149 à 549 DH), bien en dessous d'une journée de consultant. |
| Pro (Gold) | 1 290 à 1 490 DH / mois | Approbations, budget annuel, centres de coûts, jusqu'à 3 sites et 10 utilisateurs, prestations récurrentes | Pour les PME de 20 à 200 salariés avec une fonction achats ou finance. |
| Entreprise (Platinum) | Sur devis, à partir de 3 500 DH / mois | Multi-sites illimités, interlocuteur dédié, exports comptables et UBL, engagements de service | Pour les groupes et les donneurs d'ordre de marchés publics. |

Paiement annuel par virement avec une remise (par exemple deux mois offerts) : c'est le moyen de paiement dominant chez les entreprises.

### Côté sous-traitant : commission par bibliothèque et dégressive

La règle V2 (20 %) devrait devenir un barème par domaine, ce que permet déjà la règle de commission versionnée.

| Situation | Taux proposé | Justification |
|---|---|---|
| Première mission avec un nouveau client, domaines à forte marge (IT, conseil, juridique, comptabilité, communication) | 12 à 15 % | Proche des références internationales, acceptable pour des prestations à taux journalier élevé. |
| Première mission, domaines à faible marge (BTP, logistique, maintenance) | 5 à 8 %, avec plafond par mission | Une commission de 20 % dépasse souvent la marge d'une entreprise du BTP. |
| Missions répétées avec le même client (après 6 mois ou 3 missions) | 5 à 8 % | Réduit l'intérêt de sortir de la plateforme. |
| Client amené par le sous-traitant (cas F de la règle V2) | 5 % | Malt descend à 2 % ; la règle V2 prévoit 10 %. |
| Commission minimale par mission | 150 à 250 DH | Couvre le coût de traitement des petites missions. |

Option : frais de vérification du dossier fournisseur, payés une fois (300 à 500 DH), qui donnent le badge « dossier vérifié ». Cela filtre les inscriptions peu sérieuses et finance la revue de conformité. Ne jamais vendre de visibilité payante : cela casserait la rotation équitable (`MAT-FUNC-019`) et la confiance des clients.

### Côté franchise
- Droit d'entrée : à fixer par bibliothèque, payable comptant ou par retenue sur 6 mois (déjà prévu).
- Partage : suivre la règle validée par les associés. Tant que la règle V2 n'est pas signée par Mme Asma, ne recruter aucun franchisé hors IT.

### Exemple chiffré, à titre d'illustration uniquement

Hypothèse : 60 clients payants à 450 DH par mois, 40 missions par mois à 15 000 DH HT en moyenne, commission moyenne de 11 %.
- Abonnements : 60 × 450 = 27 000 DH par mois.
- Commissions : 40 × 15 000 × 11 % = 66 000 DH par mois.
- Total : environ 93 000 DH HT par mois, avant coûts et partage.

L'enseignement : **la commission rapporte plus que l'abonnement**. Il faut donc d'abord maximiser le nombre de missions, ce qui plaide pour un accès client gratuit au démarrage. Ces chiffres ne sont pas une prévision : aucune donnée réelle de volume ou de panier moyen n'existe encore.

---

## 6. Comment encaisser l'argent

| Flux | Méthode recommandée | Statut actuel |
|---|---|---|
| Abonnement mensuel | Carte via CMI | Adaptateur CMI écrit, pas prouvé en réel. |
| Abonnement annuel | Virement avec référence de facture | RIB Matricia non configuré. |
| Commission | Facture après encaissement confirmé de la mission, virement sous 7 jours, relances J+4/J+6/J+7, blocage des nouvelles opportunités à J+8 | Facturation automatique en place ; encaissement des commissions bloqué (G1) ; RIB manquant. |
| Commission, étape suivante | Paiement de la mission par le client via un établissement de paiement agréé (CMI, Attijari Payment, Pay10 ou autre), avec reversement automatique au sous-traitant et retenue de la commission | À étudier avec un juriste : Matricia ne doit pas détenir les fonds sans agrément (loi 103-12). |
| Option à étudier | Frais de service côté client (par exemple 3 à 5 %), ajoutés à la facture d'abonnement | Fait payer une partie au client, qui paie déjà Matricia ; réduit la dépendance à la bonne foi du sous-traitant. |
| Droit d'entrée franchise | Virement ou retenue sur 6 mois | Formule de solde non validée (DR-008). |

Argument à mettre en avant : **la commission n'est facturée qu'après que le client a payé le sous-traitant**. Pour une TPE souvent payée tard, c'est rassurant.

---

## 7. Comment commercialiser

### Cible de départ
- **Ville** : Casablanca, puis Rabat.
- **Domaines** : trois bibliothèques, décision du 2026-12-12, parce que leurs contenus et intervenants sont déjà prêts.
  - **IT** : un franchisé existe déjà (Hatim Ahmitech, sans droit d'entrée), les prestations récurrentes (support, infogérance, cybersécurité) génèrent des commissions régulières.
  - **Comptabilité et fiscalité** : la facture électronique 2026, la loi 69-21 et la retenue à la source créent une urgence immédiate.
  - **Communication et marketing** : besoin fréquent des PME (site, identité, réseaux sociaux), missions courtes qui génèrent du volume et des avis.
  - Les trois se vendent ensemble au même client grâce au passeport unique.
- **Clients** : PME de 10 à 200 salariés sans direction des achats.
- **Sous-traitants** : petites sociétés et auto-entrepreneurs qualifiés.

### Offres d'entrée (missions « portes d'entrée »)
1. « Prêt pour la facture électronique 2026 » : diagnostic, mise en place, connexion.
2. « Dossier fournisseur prêt pour les marchés publics » : pour les sous-traitants, avec le Passeport Matricia.
3. « Montage de dossier de prime TPME » (Charte de l'investissement).
4. « Audit de cybersécurité de base » pour la bibliothèque IT.

### Canaux
1. **Experts-comptables** : prescripteurs de confiance des PME. Leur proposer un rôle d'apporteur, avec le parrainage (`MAT-FUNC-035`) et une part de commission sur les clients apportés.
2. **Organismes d'appui** : Maroc PME (PACTE TPME), réseau DigiTPME, CRI, chambres de commerce. Se faire référencer comme outil.
3. **WhatsApp Business** pour les relances, les alertes et la prise de contact.
4. **Événements** : salons tech et PME à Casablanca.
5. **Franchisés** : seulement après preuve chiffrée sur IT et comptabilité.

### Message
Ne pas parler de « 10 bibliothèques » ni de « 200 services ». Une promesse simple, par exemple : « Trouvez un prestataire vérifié, comparez 10 devis, suivez la mission et payez en règle. »

---

## 8. Valeur ajoutée à renforcer

1. **Le dossier de conformité fournisseur** : ICE, RC, attestations CNSS et fiscale, assurances, avec rappels d'expiration (`MAT-FUNC-028`, `029`). Pour un client, c'est la preuve qu'il travaille avec un fournisseur en règle ; pour le fournisseur, c'est un dossier réutilisable pour les marchés publics.
2. **La conformité automatique** : facture électronique, délais de paiement, retenue à la source. Peu de plateformes locales la proposent.
3. **La preuve** : contrat figé, jalons, preuves de réalisation, réception critère par critère. C'est ce qui protège le client en cas de litige.
4. **La comparaison honnête** : 10 devis structurés, feedback aux non-retenus, rotation équitable. C'est ce qui fidélise les sous-traitants.
5. **Le paiement sécurisé** (étape suivante, avec partenaire agréé) : l'argument le plus fort contre le contournement.

---

## 9. Règlements utilisables pour se positionner

| Règle | Comment s'en servir | À vérifier |
|---|---|---|
| Facture électronique (article 145-IX du CGI, plateforme DGI) | Vendre la mise en conformité ; rendre les factures Matricia compatibles UBL | Décret d'application, spécifications API, statut d'opérateur agréé |
| Loi 69-21 sur les délais de paiement | Suivre et prouver les délais ; produire l'état à déclarer | Seuils d'application, barème des amendes |
| Retenue à la source des auto-entrepreneurs | Suivre le cumul par client, alerter à 80 000 DH | Texte du CGI en vigueur, évolutions de la loi de finances |
| Décret 2-22-431 (marchés publics, 30 % TPME) | Passeport fournisseur « prêt marchés publics » ; aider les titulaires à sous-traiter à des PME | Définition exacte des TPME éligibles, pièces exigées |
| Loi 43-20 (services de confiance) | Contrats signés avec valeur juridique | Prestataire agréé par la DGSSI pour la signature qualifiée |
| Loi 09-08 (données personnelles, CNDP) | Argument de confiance : traitements déclarés, données protégées | Déclarations et autorisations de transfert à l'étranger selon l'hébergement (DR-004) |
| Loi 103-12 (établissements de paiement) | Encaisser les missions via un partenaire agréé | Montage juridique exact avec le partenaire |
| Droit commun de la franchise (DOC, loi 06-99) | Contrats de franchise clairs, document d'information précontractuel volontaire | Clauses d'exclusivité et de territoire |
| Charte de l'investissement, dispositif TPME | Mission d'entrée « montage de dossier de prime » | Taux et plafonds définitifs fixés par arrêté |

---

## 10. Plan d'action proposé

| Période | Actions |
|---|---|
| 0 à 30 jours | Faire valider par écrit la règle de commission et le partage (DR-006) ; décider gratuit ou payant côté client ; publier les prix ; saisir l'identité légale réelle et le RIB ; débloquer l'encaissement des commissions (G1, G2) ; désactiver les accès démo en production (S1, S2). |
| 30 à 60 jours | Lancer IT et comptabilité à Casablanca ; recruter 20 sous-traitants et 50 clients ; signer 5 experts-comptables apporteurs ; ajouter le suivi de la retenue à la source ; préparer l'export UBL ; vérifier la signature qualifiée. |
| 60 à 90 jours | Mesurer conversion, missions répétées, commission encaissée, délai de mise en relation, taux de contournement ; ajuster prix et taux ; étudier le paiement via un établissement agréé ; décider de l'ouverture des autres bibliothèques et franchises. |

### Indicateurs de réussite
- Part des consultations qui aboutissent à une mission.
- Nombre moyen de devis reçus par consultation (cible du Gold Master : 10).
- Commission réellement encaissée sur commission facturée.
- Part des clients qui commandent une deuxième mission.
- Part des clients gratuits qui passent à un plan payant.
- Délai entre la demande et le premier devis.

---

## 11. Limites de cette analyse
- Recherches web limitées, surtout presse et cabinets. Les textes officiels (décret de la facture électronique, CGI, loi 103-12, loi 43-20) n'ont pas été lus.
- Aucun entretien client ni prestataire : les prix proposés sont des hypothèses.
- Le code a été lu par recherche ciblée, pas fonction par fonction. L'état « implémenté » des 68 fonctions vient de `PROJECT_STATE.md` et de l'audit du 2026-12-08.

## Sources
- Le360, rapport OMTPME 2025 : https://fr.le360.ma/economie/rapport-2025-de-lomtpme-un-tissu-entrepreneurial-dynamique-mais-encore-fragile-pour-les-petites_CJO6CJHO45HZNDYWKHZHJ66RCE/
- Médias24, cash et paiements : https://medias24.com/2025/08/06/explosion-du-cash-declin-du-cheque-le-grand-ecart-des-paiements-au-maroc/
- Le360, calendrier de la facture électronique : https://fr.le360.ma/economie/facturation-electronique-le-detail-du-calendrier-de-mise-en-place_2EQSNG2DTVB6PGBBHQ6OCFT6CY/
- Edicom, facture électronique au Maroc : https://edicomgroup.com/fr/blog/maroc-obligation-facturation-electronique
- Upsilon Consulting, facture électronique 2026 : https://upsilon-consulting.com/facturation-electronique-maroc-2026/
- Sage Maroc, loi 69-21 : https://www.sage.com/fr-ma/blog/loi-69-21-sur-les-delais-de-paiement-ce-qui-va-changer-concretement-pour-les-entreprises/
- Hespress, amendes délais de paiement : https://fr.hespress.com/414120-414120.html
- Le Matin, régime auto-entrepreneur 2026 : https://lematin.ma/economie/auto-entrepreneur-ce-que-prevoit-le-regime-fiscal-en-2026/361537/amp
- Décret 2-22-431 (marchés publics) : https://newweb.ofppt.ma/sites/default/files/Decret_marches_publics_n_2_22_431_du_09_03_2023_Fr.pdf
- Hespress, marchés publics et TPME : https://fr.hespress.com/475297-marches-publics-nadia-fettah-detaille-les-mesures-en-faveur-des-tpme.html
- Loi 43-20, texte publié : https://adala.justice.gov.ma/api/uploads/2024/03/20/Service%20de%20Confiance%20pour%20les%20transactions%20%C3%A9l%C3%A9ctroniques-1710937527202.pdf
- SNRT News, signature électronique : https://snrtnews.com/fr/article/signature-en-ligne-au-maroc-entre-securite-technique-absolue-et-parfaite-equivalence-legale
- Loi 103-12, texte : https://adala.justice.gov.ma/api/uploads/2024/03/15/loi%20relative%20aux%20etablissements%20de%20credit%20et%20organismes%20assimiles-1710514746601.pdf
- Médias24, établissements de paiement : https://medias24.com/2025/10/17/la-fintech-pay10-rejoint-lecosysteme-marocain-des-paiements-numeriques/
- Upsilon Consulting, franchise au Maroc : https://upsilon-consulting.com/franchise-au-maroc/
- Médias24, cadre juridique de la franchise : https://medias24.com/2024/12/19/franchise-au-maroc-un-cadre-juridique-a-construire-face-a-des-enjeux-cruciaux/
- Le360, dispositif TPME : https://fr.le360.ma/economie/charte-de-linvestissement-le-dispositif-de-soutien-aux-tpme-desormais-operationnel_GDNGOTXTA5E5RLGHRYQJD3XFUI/
- Médias24, plafond 30 % : https://medias24.com/2025/04/11/soutien-aux-tpme-un-plafond-de-30-de-linvestissement-primable/
- Maroc.ma, DigiTPME : https://www.maroc.ma/index.php/fr/actualites/lancement-du-reseau-digitpme-pour-accelerer-la-transformation-digitale-des-tpme
- inyad, prix facturation : https://inyad.com/fr/prix/inyad-facturation
- Sage Maroc, TPE : https://www.sage.com/fr-ma/entreprise/petite-entreprise-tpe/
- Jobsquare, freelance au Maroc 2026 : https://www.jobsquare.ma/blog/119/freelance-au-maroc-en-2026-guide-complet-statut-tjm-plateformes-clients/
- La Vie Éco, freelancing : https://www.lavieeco.com/argent/salarie-freelancer-en-ligne-un-combo-gagnant/
- Le360, Tachrone.ma : https://fr.le360.ma/economie/btp-la-plateforme-tachronema-revendique-1200-professionnels-verifies-et-lance-son-application_FUPVULCQ45DR5L6RT7XAV4B2L4/
- TelQuel, réseaux sociaux au Maroc : https://telquel.ma/instant-t/2025/05/30/reseaux-sociaux-au-maroc-whatsapp-facebook-et-instagram-dominent-19-des-marocains-toujours-hors-ligne_1935598/
- Upwork, frais : https://www.upwork.com/pricing
- Keobiz, Malt : https://www.keobiz.fr/fiches-pratiques/plateformes-pour-freelances-malt/
