# Plan — prédiagnostic intelligent « Orientez votre entreprise »

**Statut :** proposition du 2026-12-06, à valider par Jalil-NEOXA.

## 1. Problème actuel

- Les 7 domaines posent les mêmes 5 questions génériques (`DIAG_COMMON_*` : responsable, indicateurs, risques, outils, incidents). Seul le nom du domaine change.
- Le vocabulaire est celui d'un auditeur, pas d'un chef d'entreprise.
- Le secteur et la taille sont demandés mais n'adaptent aucune question.
- Le résultat (« Désigner un pilote », « Mesurer pour piloter »…) est identique d'un domaine à l'autre et ne désigne aucun service.
- Le catalogue contient pourtant 40 catégories, 80 sous-catégories et 200 services que le prédiagnostic n'utilise pas.

## 2. Objectif

Détecter le **besoin réel** du client, c'est-à-dire 1 à 3 services du catalogue, avec un niveau de confiance et une explication, en 6 à 12 questions à choix unique dans une liste de situations. Le catalogue reste un référentiel interne : le client ne voit jamais un nom de bibliothèque ni de service technique.

## 3. Principes

1. **Choix uniquement.** Chaque question est une liste de situations écrites dans le langage du client ; un seul choix ; aucun champ texte.
2. **Questions adaptatives.** La question suivante est choisie selon les réponses déjà données, pas selon un ordre fixe.
3. **« Aucune de ces situations » et « Je ne sais pas » relancent** toujours avec de nouvelles propositions.
4. **Explicable.** Chaque besoin détecté indique les réponses qui l'ont révélé.
5. **Gouverné.** Questions, situations, poids, relances et seuils sont versionnés, administrables et validés à deux ; jamais écrits en dur. Le calcul se fait sur le serveur, jamais dans l'interface.

## 4. Méthode de détection

### 4.1 Score par service

Chaque service du domaine reçoit un score de vraisemblance.

- **Score de départ :** fixé par le domaine choisi, puis ajusté par le secteur et la taille. Exemple : « Inventaire et valorisation des stocks » part plus haut pour le commerce et l'industrie, et à zéro pour un indépendant de services.
- **Indices :** chaque situation proposée porte des poids vers un ou plusieurs services. Un poids positif rapproche du service (« Mes clients paient en retard » → Recouvrement), un poids négatif l'éloigne (« Ma comptabilité est à jour » → Rattrapage).
- **« Aucune de ces situations » :** indice négatif léger pour les services des situations affichées. Le moteur choisit alors naturellement une question qui couvre d'autres services.
- **« Je ne sais pas » :** aucun indice ; déclenche une question de constat (4.3).

### 4.2 Choix de la question suivante

Parmi les questions encore autorisées (secteur, taille, non posées), le moteur choisit celle qui **départage le mieux les services de tête** : celle dont les situations séparent le plus les 3 à 5 services aux meilleurs scores. Conséquences :

- un client dont le problème est clair répond à peu de questions ;
- un client hésitant reçoit des questions qui précisent ;
- on ne pose jamais une question dont aucune réponse ne changerait le résultat.

### 4.3 Relances

| Réponse | Relance |
|---|---|
| « Aucune de ces situations » | 1. Deuxième liste de la même catégorie, couvrant les services pas encore proposés. 2. Si toujours aucune : catégorie suivante du domaine. 3. Si aucun signal dans tout le domaine : liste de situations des autres domaines ; le choix fait basculer de domaine. |
| « Je ne sais pas » | Question de **constat** : des faits faciles à vérifier (« J'ai reçu une relance ou une pénalité des impôts », « Mon comptable m'envoie un bilan chaque année »). Si encore inconnu : le sujet est classé « À vérifier avec un professionnel ». |

Une seule relance par question ; jamais de boucle.

### 4.4 Cause racine

Certains services expliquent les symptômes d'autres. Des liens « cause racine » versionnés évitent de proposer le symptôme à la place de la cause. Exemple : comptabilité en retard + pénalité fiscale → besoin racine « Rattrapage comptable », besoin lié « Revue fiscale ».

### 4.5 Urgence

Une situation peut porter un signal d'urgence sans désigner de service : contrôle annoncé, échéance bancaire, pénalité reçue, salarié en conflit. L'urgence classe les besoins dans le résultat ; elle ne change pas leur détection.

### 4.6 Arrêt

Le parcours s'arrête dès que l'une de ces conditions est remplie :

- le premier service dépasse le seuil de confiance **et** devance nettement le deuxième ;
- aucune question restante ne peut changer le classement ;
- 12 questions ont été posées.

Seuils et écart minimal sont administrables.

### 4.7 Résultat

- 1 à 3 besoins, chacun avec : intitulé client, niveau (**Besoin net**, **Besoin probable**, **À vérifier**), urgence, et les réponses qui l'ont révélé.
- Bouton « Préparer ma demande » : la demande est créée avec le service détecté et les réponses déjà converties en réponses du questionnaire de demande, pour éviter toute ressaisie.
- Le résultat garde la version des règles utilisée.

## 5. Contenu à rédiger

Par bibliothèque (10 bibliothèques, 7 domaines client) :

- 1 question d'aiguillage pour les domaines à deux bibliothèques (Clients : SALES/COM ; Contrats : LEGAL/INS ; Opérations : LOG/BTP) ;
- 1 à 2 questions de situation par catégorie (4 catégories) ;
- 1 liste de relance « Aucune » par catégorie ;
- 1 question de constat par catégorie pour « Je ne sais pas » ;
- poids situation → service pour les 20 services ;
- règles de visibilité par secteur et taille ;
- liens cause racine et signaux d'urgence.

Volume estimé : 120 à 150 questions FR et AR ; chaque client en voit 6 à 12. Le bilan général reçoit 1 question de situation par domaine qui aiguille vers le bon entonnoir.

Le secteur passe de 5 à une liste plus fine si nécessaire (par exemple : santé et social, restauration et hôtellerie, transport), à valider avec le contenu.

## 6. Données et administration

- Règles stockées par bibliothèque dans des versions immuables : questions, situations, poids, scores de départ par secteur et taille, relances, constats, causes racines, signaux d'urgence, seuils.
- Réutilisation du moteur de questionnaires existant (`question_versions`, `question_rules`) lorsqu'il couvre le besoin ; tables dédiées pour les poids et les seuils sinon.
- Écran admin « Prédiagnostic » : édition d'une nouvelle version, double validation, et **simulateur** qui rejoue un parcours et affiche les scores à chaque étape.
- Contrôles serveur à la publication : chaque service est atteignable par au moins un chemin ; chaque question a sa relance et son constat ; FR et AR complets.
- Sessions de prédiagnostic enregistrées (anonymes tant que le client n'a pas de compte) avec la version des règles, pour la mesure (section 7).

## 7. Mesure et amélioration

- Tableau de bord admin : pour chaque besoin détecté, part des clients qui ont ensuite demandé ce service, abandonné, ou demandé un autre service.
- Questions les plus souvent répondues « Je ne sais pas » ou « Aucune » : à reformuler en priorité.
- Les poids ne changent jamais automatiquement : toute correction passe par une nouvelle version validée.

## 8. Étapes

| # | Étape | Livrable | Preuve |
|---|---|---|---|
| 1 | Contenu pilote : domaine Comptabilité (ACC) complet | Document FR/AR validé par Jalil-NEOXA | Validation écrite |
| 2 | Modèle de règles versionné et moteur serveur | Migration, fonctions, RLS | pgTAP : scores, choix de question, relances, arrêt, cause racine, isolation |
| 3 | Écran public adaptatif | Parcours FR/AR, 360 px, clavier, lecteur d'écran | Tests unitaires, E2E, accessibilité |
| 4 | Passage à la demande | Demande préremplie, enregistrement dans l'espace client | E2E prédiagnostic → demande |
| 5 | Contenu des 9 autres bibliothèques | Règles publiées par version | Contrôle de couverture : 200 services atteignables |
| 6 | Écran admin et simulateur | Édition, double validation, simulation | Tests unitaires, E2E, pgTAP double validation |
| 7 | Tableau de bord de mesure | Indicateurs par besoin et par question | Tests unitaires et E2E |
| 8 | Retrait de l'ancien prédiagnostic générique | Suppression des questions `DIAG_COMMON_*` côté public | Suite complète verte |

L'audit final unique couvre ce parcours avec le reste de la plateforme.
