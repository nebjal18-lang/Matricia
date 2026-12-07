# Bilan général — « Je ne sais pas, faites un bilan général »

Règles communes : `00_REGLES_COMMUNES.md`.

Le bilan général ne cherche pas un service : il cherche **le bon domaine**, puis bascule dans l'entonnoir de ce domaine. Il remplace l'ancien tronc commun (plan d'action, suivi des ventes, sauvegardes, trace des décisions, question libre), qui est supprimé.

## 1. Fonctionnement

1. Le client répond à une question par domaine (7 questions au plus), dans un ordre adapté au secteur.
2. Chaque réponse donne des points au domaine et un premier indice vers un service.
3. Dès qu'un domaine atteint **3 points**, le moteur propose : « Nous avons repéré un sujet prioritaire : [domaine]. On regarde ça de plus près ? » avec deux choix : « Oui, continuer sur ce sujet » ou « Voir les autres sujets d'abord ».
4. Sans domaine à 3 points après les 7 questions, le résultat affiche les deux domaines les mieux notés avec « À vérifier avec un professionnel ».

Le parcours total reste limité à 12 questions : les questions déjà posées ici comptent.

## 2. Ordre selon le secteur

| Secteur | Ordre des questions |
|---|---|
| `COMM` | G-CLI, G-ACC, G-OPS, G-IT, G-EQU, G-JUR, G-QUA |
| `IND`, `AGRO` | G-QUA, G-OPS, G-ACC, G-EQU, G-CLI, G-JUR, G-IT |
| `SERV` | G-CLI, G-ACC, G-IT, G-JUR, G-EQU, G-OPS, G-QUA |
| `BTPI` | G-OPS, G-JUR, G-ACC, G-QUA, G-EQU, G-CLI, G-IT |
| `HORECA` | G-QUA, G-CLI, G-EQU, G-ACC, G-OPS, G-JUR, G-IT |
| `TRANS` | G-OPS, G-JUR, G-EQU, G-ACC, G-IT, G-CLI, G-QUA |
| `SANTE` | G-JUR, G-EQU, G-QUA, G-ACC, G-IT, G-CLI, G-OPS |
| `AUTRE` | G-ACC, G-CLI, G-EQU, G-IT, G-JUR, G-OPS, G-QUA |

## 3. Questions

Chaque question se termine par « Rien de tout cela » (aucun point) et « Je ne sais pas » (le domaine reçoit 1 point « À vérifier »).

### G-ACC — Argent et chiffres

- **FR :** Côté argent et administration, laquelle de ces situations vous ressemble ?
- **AR :** في ما يخص المال والإدارة، أي من هذه الحالات تشبه وضعكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Ma comptabilité ou mes déclarations sont en retard | محاسبتي أو تصريحاتي متأخرة | Domaine ACC +3 ; ACC-CLEANUP +1, ACC-VAT +1 ⚡ |
| b | La trésorerie est tendue ou des clients ne paient pas | الخزينة متوترة أو زبناء لا يؤدون | Domaine ACC +3 ; ACC-TREASURY +1, ACC-COLLECTION +1 |
| c | Je ne sais pas si je gagne vraiment de l'argent | لا أعرف إن كنت أربح فعلاً | Domaine ACC +2 ; ACC-COSTING +1 |

### G-CLI — Clients et ventes

- **FR :** Avec vos clients, laquelle de ces situations vous ressemble ?
- **AR :** مع زبنائكم، أي من هذه الحالات تشبه وضعكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je n'ai pas assez de clients | ليس لدي ما يكفي من الزبناء | Domaine CLI +3 ; SALES-LEADGEN +1 |
| b | On ne me connaît pas ou mon image n'est pas à la hauteur | لا يعرفني الناس أو صورتي ليست في المستوى | Domaine CLI +3 ; départ COM ; COM-BRAND +1 |
| c | Mes clients ne reviennent pas ou se plaignent | زبنائي لا يعودون أو يشتكون | Domaine CLI +2 ; SALES-LOYALTY +1 |

### G-IT — Informatique

- **FR :** Avec votre informatique, laquelle de ces situations vous ressemble ?
- **AR :** في ما يخص معلومياتكم، أي من هذه الحالات تشبه وضعكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Nous n'avons pas de sauvegarde ou nous avons été piratés | ليست لدينا نسخ احتياطية أو تعرضنا لقرصنة | Domaine IT +3 ; IT-BACKUP +1, IT-CYBER-AUDIT +1 ⚡ |
| b | Nous n'avons pas de site ou nos outils ne suivent plus | ليس لدينا موقع أو أدواتنا لم تعد كافية | Domaine IT +2 ; IT-WEB-SHOWCASE +1, IT-ERP-CRM +1 |
| c | Internet, le réseau ou le téléphone posent souvent problème | الإنترنت أو الشبكة أو الهاتف تطرح مشاكل غالباً | Domaine IT +2 ; IT-NETWORK +1 |

### G-JUR — Contrats, conformité et assurances

- **FR :** Côté juridique et assurances, laquelle de ces situations vous ressemble ?
- **AR :** في الجانب القانوني والتأمين، أي من هذه الحالات تشبه وضعكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | J'ai un litige, un impayé important ou une procédure | لدي نزاع أو دين مهم غير مؤدى أو مسطرة قضائية | Domaine JUR +3 ; LEGAL-PRE-LITIGATION +1 ⚡ |
| b | Je travaille sans contrats écrits ou sans conditions de vente | أعمل دون عقود مكتوبة أو دون شروط بيع | Domaine JUR +3 ; LEGAL-CONTRACT-DRAFT +1, LEGAL-GTC +1 |
| c | Je ne sais pas si je suis bien assuré | لا أعرف إن كنت مؤمّناً جيداً | Domaine JUR +2 ; départ INS ; INS-POLICY-AUDIT +1 |

### G-EQU — Équipe

- **FR :** Avec votre équipe, laquelle de ces situations vous ressemble ?
- **AR :** مع فريقكم، أي من هذه الحالات تشبه وضعكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je n'arrive pas à recruter ou les gens partent vite | لا أستطيع التوظيف أو الناس يغادرون بسرعة | Domaine EQU +3 ; HR-RECRUIT +1, HR-ONBOARD +1 |
| b | La paie ou les déclarations CNSS me posent problème | الأجور أو تصريحات الضمان الاجتماعي تطرح لي مشكلاً | Domaine EQU +3 ; HR-PAYROLL +1 |
| c | Il y a des tensions ou un conflit dans l'équipe | هناك توترات أو نزاع داخل الفريق | Domaine EQU +3 ; HR-ENGAGEMENT +1, HR-RELATIONS +1 ⚡ |

Visible : masquée pour `SOLO` sauf la réponse a (« Je voudrais recruter ma première personne » pour `SOLO`, AR : « أود توظيف أول شخص »).

### G-OPS — Achats, stocks et locaux

- **FR :** Pour vos achats, stocks et locaux, laquelle de ces situations vous ressemble ?
- **AR :** في ما يخص مشترياتكم ومخزونكم ومقراتكم، أي من هذه الحالات تشبه وضعكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | J'achète trop cher ou mes fournisseurs ne sont pas fiables | أشتري بثمن مرتفع أو مورديّ غير موثوقين | Domaine OPS +3 ; départ LOG achats ; LOG-CONTRACT-NEG +1 |
| b | Mon stock ou mes livraisons sont mal maîtrisés | مخزوني أو عمليات التسليم غير متحكم فيها | Domaine OPS +3 ; départ LOG stocks ; LOG-INVENTORY-OPT +1 |
| c | J'ai des travaux à faire ou mes locaux sont en mauvais état | لدي أشغال يجب إنجازها أو مقراتي في حالة سيئة | Domaine OPS +3 ; départ BTP ; BTP-RENOV +1, BTP-MAINT +1 |

### G-QUA — Qualité et sécurité

- **FR :** Côté qualité et sécurité, laquelle de ces situations vous ressemble ?
- **AR :** في ما يخص الجودة والسلامة، أي من هذه الحالات تشبه وضعكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Un client exige une certification ISO | زبون يشترط شهادة إيزو | Domaine QUA +3 ; QHSE-CERT-PREP +1 ⚡ |
| b | Nous avons eu un accident du travail ou un contrôle sanitaire | تعرضنا لحادثة شغل أو لمراقبة صحية | Domaine QUA +3 ; QHSE-SAFETY-AUDIT +1, QHSE-FOOD-AUDIT +1 ⚡ |
| c | Les mêmes erreurs ou réclamations reviennent | نفس الأخطاء أو الشكايات تتكرر | Domaine QUA +2 ; QHSE-CAPA +1 |

## 4. Résultat du bilan

- **Domaine repéré et approfondi :** résultat normal du domaine (1 à 3 besoins), plus la mention des autres domaines à 2 points ou plus : « Autre sujet à regarder ensuite : … ».
- **Aucun domaine à 3 points :** les deux domaines les mieux notés sont présentés « À vérifier avec un professionnel », avec le bouton « Préparer ma demande » pour un diagnostic sur place.
- **Aucun point du tout :** « Aucune priorité particulière ne ressort de vos réponses. Ce résultat n'est pas une attestation. » (texte existant conservé).
