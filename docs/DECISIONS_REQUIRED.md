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
