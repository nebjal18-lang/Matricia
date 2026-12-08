# Domaine — Qualité, sécurité au travail et certifications (QHSE)

Règles communes : `00_REGLES_COMMUNES.md`. 20 services couverts (section 6).

## 1. Score de départ selon le contexte

| Contexte | Effet |
|---|---|
| `AGRO`, `HORECA` | QHSE-HACCP +1, QHSE-FOOD-AUDIT +1, QHSE-ISO22000 +1 |
| `IND` | QHSE-ISO9001 +1, QHSE-METROLOGY +1, QHSE-RISK-ASSESS +1, QHSE-WASTE +1 |
| `BTPI` | QHSE-HSE-PLAN +1, QHSE-RISK-ASSESS +1 |
| `SANTE` | QHSE-ISO17025 +1, QHSE-DOC-MGMT +1 |
| `SERV`, `COMM` | QHSE-FOOD-AUDIT exclu, QHSE-HACCP exclu, QHSE-ISO22000 exclu, QHSE-ISO17025 exclu, QHSE-METROLOGY exclu (sauf réponse explicite) |
| `SOLO` | QHSE-INTEGRATED exclu, QHSE-ISO45001 exclu, QHSE-INTERNAL-AUDIT exclu |
| `ME` | QHSE-INTEGRATED +1, QHSE-INTERNAL-AUDIT +1, QHSE-ISO45001 +1 |

## 2. Catégorie « Documentation et certifications »

### QHSE-S1 — Situation · certification

- **FR :** Une certification est-elle en jeu pour vous ?
- **AR :** هل هناك شهادة مطابقة مطروحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Non, ce n'est pas un sujet pour nous | لا، ليس موضوعاً بالنسبة لنا | QHSE-CERT-PREP −2 |
| b | Un client ou un appel d'offres exige une certification ISO | زبون أو طلب عروض يشترط شهادة إيزو | QHSE-CERT-PREP +3, QHSE-ISO9001 +1 ⚡ |
| c | Nous sommes certifiés et l'audit de renouvellement approche | نحن حاصلون على الشهادة واقترب افتحاص التجديد | QHSE-INTERNAL-AUDIT +3, QHSE-CERT-PREP +1 ⚡ |
| d | Nous voulons regrouper qualité, sécurité et environnement en un seul système | نريد جمع الجودة والسلامة والبيئة في نظام واحد | QHSE-INTEGRATED +3 |
| e | Nos procédures ne sont écrites nulle part, ou sont introuvables | إجراءاتنا غير مكتوبة أو لا يمكن إيجادها | QHSE-DOC-MGMT +3 |

#### QHSE-P1 — Approfondissement (si QHSE-S1 = b)

- **FR :** Quelle certification vous demande-t-on ?
- **AR :** ما هي الشهادة المطلوبة منكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | ISO 9001 (qualité) | إيزو 9001 (الجودة) | QHSE-ISO9001 +3 |
| b | ISO 14001 (environnement) | إيزو 14001 (البيئة) | QHSE-ISO14001 +3 |
| c | ISO 45001 (santé et sécurité au travail) | إيزو 45001 (الصحة والسلامة في العمل) | QHSE-ISO45001 +3 |
| d | ISO 22000 ou HACCP (sécurité des aliments) | إيزو 22000 أو HACCP (سلامة الأغذية) | QHSE-ISO22000 +2, QHSE-HACCP +2 |
| e | ISO/IEC 17025 (laboratoire) | إيزو/IEC 17025 (المختبر) | QHSE-ISO17025 +3 |

#### QHSE-C1 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Nous avons perdu un marché faute de certification | خسرنا صفقة بسبب غياب الشهادة | QHSE-CERT-PREP +3 |
| b | Chacun travaille à sa manière, sans procédure commune | كل واحد يعمل بطريقته دون إجراء مشترك | QHSE-DOC-MGMT +2, QHSE-PROCESS +1 |

QHSE-S1 n'a pas de relance `R` : ses services sont déjà proposés ou atteints par QHSE-P1.

## 3. Catégorie « Qualité, processus et environnement »

### QHSE-S2 — Situation · qualité

- **FR :** Côté qualité, quelle situation vous ressemble le plus ?
- **AR :** في ما يخص الجودة، أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Nos produits ou services sont réguliers et les clients satisfaits | منتجاتنا أو خدماتنا منتظمة الجودة والزبناء راضون | QHSE-CAPA −2, QHSE-PROCESS −2 |
| b | Les mêmes erreurs ou défauts reviennent sans cesse | نفس الأخطاء أو العيوب تتكرر باستمرار | QHSE-CAPA +3 |
| c | Les tâches sont mal organisées, on perd du temps | المهام سيئة التنظيم ونضيع الوقت | QHSE-PROCESS +3 |
| d | Les défauts viennent souvent de nos fournisseurs | العيوب تأتي غالباً من مورّدينا | QHSE-SUPPLIER-QUALITY +3, LOG-SUP-QUAL +1 |
| e | Un client important nous a fait une réclamation grave | زبون مهم قدم لنا شكاية خطيرة | QHSE-CAPA +3 ⚡ |

#### QHSE-R2 — Relance « Aucune »

- **FR :** Et parmi ces situations ?
- **AR :** وماذا عن هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Nos instruments de mesure ne sont jamais vérifiés ni étalonnés | أدوات القياس لدينا لا تُراقب ولا تُعاير أبداً | QHSE-METROLOGY +3 |
| b | Nous voulons vérifier nous-mêmes que notre système fonctionne | نريد التحقق بأنفسنا من أن نظامنا يعمل | QHSE-INTERNAL-AUDIT +3 |

### QHSE-S3 — Situation · environnement

- **FR :** Côté environnement, quelle situation vous ressemble le plus ?
- **AR :** في ما يخص البيئة، أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Pas d'enjeu particulier pour nous | لا يوجد رهان خاص بالنسبة لنا | QHSE-WASTE −2, QHSE-ENV-AUDIT −2 |
| b | Nous ne savons pas quoi faire de nos déchets | لا نعرف ماذا نفعل بنفاياتنا | QHSE-WASTE +3 |
| c | Les autorités ou un client nous interrogent sur notre impact environnemental | السلطات أو زبون يسألوننا عن أثرنا البيئي | QHSE-ENV-AUDIT +3 ⚡ |
| d | Nous voulons réduire notre impact et le faire reconnaître | نريد تقليص أثرنا والحصول على اعتراف بذلك | QHSE-ISO14001 +3, QHSE-ENV-AUDIT +1 |

Visible : masquée pour `SERV` et `SOLO` sauf si le domaine a été choisi pour l'environnement (QHSE-P1 = b).

## 4. Catégorie « Santé, sécurité et sécurité alimentaire »

### QHSE-S4 — Situation · sécurité au travail

- **FR :** Pour la sécurité de vos équipes, quelle situation vous ressemble le plus ?
- **AR :** في ما يخص سلامة فرقكم، أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Les risques sont connus et les accidents rares | المخاطر معروفة والحوادث نادرة | QHSE-RISK-ASSESS −2, QHSE-SAFETY-AUDIT −2 |
| b | Nous avons eu un ou plusieurs accidents du travail | تعرضنا لحادثة شغل أو أكثر | QHSE-SAFETY-AUDIT +3, QHSE-RISK-ASSESS +1 ⚡ |
| c | Nous n'avons jamais listé les dangers de chaque poste | لم نحصِ أبداً مخاطر كل منصب عمل | QHSE-RISK-ASSESS +3 |
| d | Un chantier ou un site exige un plan de sécurité | ورش أو موقع يشترط مخطط سلامة | QHSE-HSE-PLAN +3 ⚡ |
| e | L'inspection du travail nous a fait des remarques | مفتشية الشغل وجهت لنا ملاحظات | QHSE-SAFETY-AUDIT +3 ⚡ |

#### QHSE-C4 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Nos équipes manipulent des machines, des produits chimiques ou travaillent en hauteur | فرقنا تستعمل آلات أو مواد كيميائية أو تعمل في المرتفعات | QHSE-RISK-ASSESS +3 |
| b | Les équipements de protection ne sont pas toujours portés | معدات الوقاية لا تُرتدى دائماً | QHSE-SAFETY-AUDIT +2, QHSE-RISK-ASSESS +1 |

QHSE-S4 : QHSE-ISO45001 est atteint par QHSE-P1 c ; pas de relance `R`.

### QHSE-S5 — Situation · aliments

- **FR :** Manipulez-vous des aliments ?
- **AR :** هل تتعاملون مع المواد الغذائية؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Non | لا | QHSE-HACCP exclu, QHSE-FOOD-AUDIT exclu, QHSE-ISO22000 exclu |
| b | Oui, et nous n'avons pas de plan d'hygiène écrit | نعم، وليس لدينا مخطط نظافة مكتوب | QHSE-HACCP +3 |
| c | Oui, et nous attendons un contrôle de l'ONSSA ou d'un client | نعم، وننتظر مراقبة من المكتب الوطني للسلامة الصحية للمنتجات الغذائية أو من زبون | QHSE-FOOD-AUDIT +3 ⚡ |
| d | Oui, et un acheteur exige une certification sécurité des aliments | نعم، ومشترٍ يشترط شهادة سلامة الأغذية | QHSE-ISO22000 +3 |
| e | Oui, et nous avons eu une intoxication ou un retour produit | نعم، وتعرضنا لتسمم أو إرجاع منتج | QHSE-FOOD-AUDIT +3, QHSE-HACCP +1 ⚡ |

Visible : posée d'office pour `AGRO` et `HORECA` ; ailleurs, réponses b à e sous la seule réponse « Oui » après un premier choix « Oui / Non ».

## 5. Laboratoires

### QHSE-S6 — Situation · laboratoire et mesure

- **FR :** Avez-vous un laboratoire ou des instruments de mesure à faire reconnaître ?
- **AR :** هل لديكم مختبر أو أدوات قياس يجب الاعتراف بها؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Non | لا | QHSE-ISO17025 exclu, QHSE-METROLOGY −2 |
| b | Notre laboratoire doit être accrédité | يجب اعتماد مختبرنا | QHSE-ISO17025 +3 |
| c | Nous devons organiser l'étalonnage de nos instruments | علينا تنظيم معايرة أدواتنا | QHSE-METROLOGY +3 |

Visible : posée pour `IND`, `AGRO`, `SANTE`, ou si QHSE-R2 = a.

## 6. Couverture des 20 services

| Service | Atteint par |
|---|---|
| QHSE-CERT-PREP | S1 b c · C1 a |
| QHSE-INTERNAL-AUDIT | S1 c · R2 b |
| QHSE-INTEGRATED | S1 d |
| QHSE-DOC-MGMT | S1 e · C1 b |
| QHSE-ISO9001 | S1 b · P1 a |
| QHSE-ISO14001 | P1 b · S3 d |
| QHSE-ISO45001 | P1 c |
| QHSE-ISO22000 | P1 d · S5 d |
| QHSE-ISO17025 | P1 e · S6 b |
| QHSE-CAPA | S2 b e |
| QHSE-PROCESS | S2 c · C1 b |
| QHSE-SUPPLIER-QUALITY | S2 d |
| QHSE-METROLOGY | R2 a · S6 c |
| QHSE-WASTE | S3 b |
| QHSE-ENV-AUDIT | S3 c d |
| QHSE-SAFETY-AUDIT | S4 b e · C4 b |
| QHSE-RISK-ASSESS | S4 b c · C4 a b |
| QHSE-HSE-PLAN | S4 d |
| QHSE-HACCP | P1 d · S5 b e |
| QHSE-FOOD-AUDIT | S5 c e |

## 7. Causes racines

| Cause | Besoin lié | Condition |
|---|---|---|
| QHSE-DOC-MGMT | QHSE-CERT-PREP | les deux détectés |
| QHSE-PROCESS | QHSE-CAPA | les deux détectés |
| QHSE-RISK-ASSESS | QHSE-SAFETY-AUDIT | sauf QHSE-S4 = b ou e |
| QHSE-HACCP | QHSE-ISO22000 | les deux détectés |
| QHSE-ENV-AUDIT | QHSE-ISO14001 | les deux détectés |

Lien avec d'autres domaines : QHSE-S4 b propose aussi INS-WORK-ACC en besoin lié ; QHSE-S2 d propose aussi LOG-SUP-QUAL.

## 8. Ordre initial

S1, S2, S4, S5, S3, S6 (`AGRO`, `HORECA` : S5 en premier ; `BTPI` : S4 en premier). Le moteur réordonne ensuite selon la question qui départage le mieux les services en tête.
