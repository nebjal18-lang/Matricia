# Matricia — décisions réellement requises

Les travaux indépendants continuent; cette liste ne contient que les choix externes ou métier impossibles à inventer.

## DR-001 — fournisseur de signature électronique

- État : modèle, niveaux de signature, preuves et mock de développement présents. Le 9 novembre 2026, le demandeur a retenu **Yousign en sandbox**, avec un lien vers l’espace de gestion des clés. Ce choix ne constitue ni une activation, ni une preuve de signature.
- Décision/validation restante : niveau de signature attendu par type de contrat, politique de webhook, exigences de certification et preuve d’intégration de l’adaptateur Yousign. Les clés doivent être configurées dans le gestionnaire de secrets, sans copie dans Git ou les rapports.
- Option sûre en attendant : maintenir la signature réelle désactivée et échouer fermé; ne jamais présenter le mock comme une signature réelle.
- Impact : bloque la preuve P0 de contractualisation électronique en production, sans bloquer les corrections UX indépendantes.

## DR-002 — publication commerciale des prix d'abonnement

- État : plans et gestion d'abonnement existent; aucune autorisation métier nouvelle de publier des montants ne doit être déduite du code.
- Décision requise : confirmer les plans/avantages et tarifs publiables.
- Option sûre en attendant : présenter uniquement les avantages validés sans prix inventé ni faux bouton de paiement.

## DR-003 — comptes et sandbox des fournisseurs externes

- État : adaptateurs CMI/PayPal, email, social, scanner et marketing existent; une variable locale ne prouve pas l'activation ni la conformité d'un compte externe.
- Décision/coordination requise : comptes sandbox autorisés, domaines vérifiés, scopes, webhooks et destinataires de test.
- Option sûre en attendant : modes sandbox/démo avec garde production fermée.

## DR-004 — validations externes de gouvernance et de release

- État : le code admin prévoit les validations CNDP traitement/transfert, la revue experte du catalogue FR/AR et des mappings, ainsi que les preuves de restauration, pentest et préparation incident.
- Décision/coordination requise : responsables habilités, références de validation et preuves datées; autorisation de production distincte après checklist verte.
- Option sûre en attendant : conserver les capacités concernées non publiées ou fail-closed, sans inventer une approbation.
- Impact : ne bloque pas les tests de développement, mais empêche de signer la release production comme complète.

## Espace sous-traitant — paiement de Matricia et retenue à la source (2026-12-06)

- État : la page Argent explique le cycle mensuel et le paiement par virement avec le numéro de facture en référence ; la déclaration « J’ai payé » avec justificatif fonctionne. Aucune coordonnée bancaire de Matricia n’est affichée, car aucune valeur validée n’existe dans le code ni dans la configuration.
- Décision requise (Finance) : RIB de Matricia par devise et format exact de la référence de virement ; règle de retenue à la source applicable aux commissions facturées au sous-traitant (applicable ou non, taux, justificatif).
- Option sûre en attendant : ne pas afficher de RIB inventé ; laisser la retenue à la source hors calcul côté sous-traitant.
- Impact : le sous-traitant doit obtenir le RIB sur la facture Matricia ou auprès de Matricia tant que la valeur n’est pas configurée.

## Espace sous-traitant — signature du contrat partenaire (audit PR-9, 2026-12-07)
- État : le statut du contrat partenaire (`partner_contract_status = SIGNED`) est une simple déclaration de l'administration ; aucun document signé n'est produit par la plateforme. L'espace sous-traitant explique la procédure et liste les pièces déposées.
- Décision requise (Juridique / direction) : texte versionné du contrat partenaire sous-traitant, niveau de signature électronique attendu (simple ou avancée) et prestataire de signature retenu en production.
- Option sûre en attendant : ne rien afficher comme « signé électroniquement » ; conserver la décision admin tracée, sans inventer de modèle de contrat.
- Impact : la preuve de signature reste hors plateforme tant que le modèle n'est pas validé.

## DR-005 — attribution « amené par la franchise »

- État : les invitations sous-traitant et client existent ; aucune attribution durable et versionnée « amené par » n'est enregistrée ni affichée.
- Décision requise : qui fait foi (invitation acceptée, code, déclaration), durée de validité, preuve, procédure de contestation entre franchises.
- Option sûre en attendant : ne rien afficher comme attribué ; aucun calcul de part qui en dépende.

## DR-006 — commission missions V2

- État : proposition `docs/finance/PROPOSITION_REGLE_COMMISSION_MISSIONS_V2.md` (cas A à F, prime d'apport unique) adoptée par Jalil, non validée par Mme Asma ; en conflit avec la règle 50/25/25 d'`AGENTS.md`.
- Décision requise : validation écrite de Mme Asma, mise à jour du Gold Master / `AGENTS.md` / `docs/finance`, première version de règle administrable.
- Option sûre en attendant : règle existante inchangée ; aucune nouvelle part codée ni affichée.

## DR-007 — rattachement de l'opérateur franchise IT (Hatim Ahmitech)

- État : constat d'audit FR-1, l'opérateur IT n'est rattaché à aucun mandat franchise ; la règle 50 % Hatim Ahmitech / 50 % Jalil-NEOXA / 0 % Mme Asma, sans droit d'entrée, ne peut pas s'appliquer.
- Décision requise : organisation, mandat et périmètre IT à créer, par qui et à quelle date.
- Option sûre en attendant : pas de relevé ni de part IT affichés.

## DR-008 — solde du droit d'entrée

- État : formule affichée « principal − (paiements + retenues) + |annulations| », non validée par la Finance.
- Décision requise : formule officielle et traitement des retenues et annulations.
- Option sûre en attendant : montant marqué « à valider par la Finance ».

## DR-009 — délais affichés aux franchisés

- État : délais de réponse à une demande, de relance et de contestation d'un relevé non fixés par une règle versionnée.
- Décision requise : valeurs et source réglementaire ou contractuelle.
- Option sûre en attendant : ne pas afficher de délai chiffré.
