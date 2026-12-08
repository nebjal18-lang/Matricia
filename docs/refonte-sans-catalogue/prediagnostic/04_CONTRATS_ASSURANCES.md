# Domaine — Contrats, conformité et assurances (LEGAL, INS)

Règles communes : `00_REGLES_COMMUNES.md`. 40 services couverts (section 7).

## 1. Aiguillage

### JUR-A1 — Aiguillage

- **FR :** Qu'est-ce qui vous préoccupe le plus ?
- **AR :** ما الذي يقلقكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Un contrat à rédiger, signer ou vérifier | عقد يجب تحريره أو توقيعه أو مراجعته | Départ LEGAL, contrats ; LEGAL-CONTRACT-REVIEW +1 |
| b | Un litige, un impayé ou une menace de procès | نزاع أو دين غير مؤدى أو تهديد بدعوى | Départ LEGAL, litiges ; LEGAL-PRE-LITIGATION +1 ⚡ |
| c | Créer ou réorganiser ma société, mes associés | إنشاء أو إعادة تنظيم شركتي أو علاقتي بالشركاء | Départ LEGAL, sociétés ; LEGAL-CREATE +1 |
| d | Être en règle avec la loi (données, autorisations, marque) | الامتثال للقانون (المعطيات، التراخيص، العلامة) | Départ LEGAL, conformité ; LEGAL-COMPLIANCE-AUDIT +1 |
| e | Être bien assuré ou être indemnisé après un sinistre | التأمين الجيد أو الحصول على تعويض بعد حادث | Départ INS ; INS-POLICY-AUDIT +1 |

## 2. Score de départ selon le contexte

| Contexte | Effet |
|---|---|
| `BTPI` | INS-CONSTRUCTION +1, LEGAL-CONTRACT-REVIEW +1 |
| `TRANS` | INS-FLEET +1, INS-CARGO +1 |
| `IND`, `AGRO` | INS-PRODUCT +1, INS-PROPERTY +1, INS-WORK-ACC +1 |
| `COMM` | LEGAL-GTC +1, LEGAL-LEASE +1, INS-CREDIT +1 |
| `SERV` | INS-PRO-LIAB +1, LEGAL-GTC +1 |
| `SANTE` | INS-PRO-LIAB +1, LEGAL-LICENSE +1, LEGAL-PRIVACY +1 |
| `HORECA` | LEGAL-LICENSE +1, LEGAL-LEASE +1, INS-GL +1 |
| `SOLO` | LEGAL-GOV exclu, LEGAL-ETHICS exclu, INS-HEALTH exclu, INS-LIFE exclu, INS-DNO exclu, INS-TENDER exclu |
| `ME` | LEGAL-ETHICS +1, LEGAL-GOV +1, INS-DNO +1, INS-MAP +1 |

## 3. LEGAL — Contrats et droit du travail

### LEGAL-S1 — Situation · contrats commerciaux

- **FR :** Avec vos contrats, quelle situation vous ressemble le plus ?
- **AR :** في ما يخص عقودكم، أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Nos contrats sont rédigés et relus par un professionnel | عقودنا محررة ومراجعة من طرف مختص | LEGAL-CONTRACT-DRAFT −2, LEGAL-CONTRACT-REVIEW −2 |
| b | Un client ou fournisseur m'envoie un contrat à signer | زبون أو مورد أرسل لي عقداً للتوقيع | LEGAL-CONTRACT-REVIEW +3 ⚡ |
| c | Je travaille avec mes clients sans contrat écrit | أعمل مع زبنائي دون عقد مكتوب | LEGAL-CONTRACT-DRAFT +3, LEGAL-GTC +1 |
| d | Je n'ai pas de conditions générales de vente | ليست لدي شروط عامة للبيع | LEGAL-GTC +3 |
| e | Je vends en ligne sans conditions d'utilisation | أبيع عبر الإنترنت دون شروط استعمال | LEGAL-GTC +3, LEGAL-PRIVACY +1 |

#### LEGAL-C1 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | J'ai déjà eu un désaccord avec un client sur ce qui était prévu | سبق أن اختلفت مع زبون حول ما كان متفقاً عليه | LEGAL-CONTRACT-DRAFT +2, LEGAL-GTC +1 |
| b | Je signe les contrats de mes clients sans les faire relire | أوقع عقود زبنائي دون مراجعتها | LEGAL-CONTRACT-REVIEW +3 |

LEGAL-S1 n'a pas de relance `R` : ses trois services sont déjà proposés.

### LEGAL-S2 — Situation · salariés

- **FR :** Avec vos salariés, quelle situation vous ressemble le plus ?
- **AR :** مع أجرائكم، أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Chaque salarié a un contrat écrit et à jour | لكل أجير عقد مكتوب ومحيّن | LEGAL-EMPLOYMENT −2 |
| b | Certains salariés n'ont pas de contrat écrit | بعض الأجراء ليس لديهم عقد مكتوب | LEGAL-EMPLOYMENT +3 ⚡ |
| c | J'ai un conflit avec un salarié ou je veux me séparer de lui | لدي نزاع مع أجير أو أريد الانفصال عنه | LEGAL-HR-DISPUTE +3 ⚡ |
| d | Un salarié m'a convoqué devant l'inspection ou le tribunal | أجير استدعاني أمام مفتشية الشغل أو المحكمة | LEGAL-HR-DISPUTE +3, LEGAL-LITIGATION +1 ⚡ |
| e | Je dois rédiger un règlement intérieur ou des documents RH | عليّ تحرير نظام داخلي أو وثائق للموارد البشرية | LEGAL-EMPLOYMENT +3 |

Visible : masquée pour `SOLO`.

## 4. LEGAL — Litiges, recouvrement et immobilier

### LEGAL-S3 — Situation · litiges et impayés

- **FR :** Quelle situation vous ressemble le plus ?
- **AR :** أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Aucun litige ni impayé important | لا نزاع ولا دين مهم غير مؤدى | LEGAL-DEBT-RECOVERY −2, LEGAL-LITIGATION −2 |
| b | Un client me doit de l'argent et ne paie pas malgré mes relances | زبون يدين لي بمال ولا يؤدي رغم تذكيراتي | LEGAL-DEBT-RECOVERY +3, LEGAL-PRE-LITIGATION +1 |
| c | Je veux envoyer une mise en demeure avant d'aller plus loin | أريد إرسال إنذار قبل المضي أبعد | LEGAL-PRE-LITIGATION +3 |
| d | Une procédure est déjà engagée contre moi ou par moi | هناك مسطرة قضائية جارية ضدي أو من طرفي | LEGAL-LITIGATION +3 ⚡ |
| e | J'ai un problème avec le bail de mon local | لدي مشكل مع عقد كراء مقري | LEGAL-LEASE +3 |

#### LEGAL-R3 — Relance « Aucune »

- **FR :** Et parmi ces situations ?
- **AR :** وماذا عن هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je vais louer ou renouveler un local commercial | سأكتري أو أجدد كراء محل تجاري | LEGAL-LEASE +3 |
| b | Un fournisseur ne livre pas ce qui était prévu | مورد لا يسلّم ما كان متفقاً عليه | LEGAL-PRE-LITIGATION +3 |

#### LEGAL-C3 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | J'ai reçu une lettre d'avocat ou une convocation | توصلت برسالة من محامٍ أو باستدعاء | LEGAL-LITIGATION +3 ⚡ |
| b | J'ai des factures impayées depuis plus de six mois | لدي فواتير غير مؤداة منذ أكثر من ستة أشهر | LEGAL-DEBT-RECOVERY +3 |
| c | Mon bail arrive à échéance cette année | ينتهي عقد كرائي هذه السنة | LEGAL-LEASE +2 |

## 5. LEGAL — Sociétés et conformité

### LEGAL-S4 — Situation · société et associés

- **FR :** Pour votre société, quelle situation vous ressemble le plus ?
- **AR :** في ما يخص شركتكم، أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je veux créer une société ou changer de forme | أريد إنشاء شركة أو تغيير شكلها | LEGAL-CREATE +3 |
| b | Nous sommes plusieurs associés sans accord écrit entre nous | نحن عدة شركاء دون اتفاق مكتوب بيننا | LEGAL-SHA +3 |
| c | Les assemblées et formalités annuelles ne sont pas faites | الجموع العامة والإجراءات السنوية غير منجزة | LEGAL-CORP-SECRETARY +3 ⚡ |
| d | Je veux développer mon concept en franchise | أريد تطوير مفهومي عبر الامتياز التجاري | LEGAL-FRANCHISE +3, LEGAL-TRADEMARK +1 |
| e | Les pouvoirs de décision ne sont pas clairs entre dirigeants | سلطات القرار غير واضحة بين المسيرين | LEGAL-GOV +3 |

#### LEGAL-C4 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je n'ai pas tenu d'assemblée générale depuis plus d'un an | لم أعقد جمعاً عاماً منذ أكثر من سنة | LEGAL-CORP-SECRETARY +3 |
| b | Un associé veut entrer ou sortir du capital | شريك يريد الدخول إلى رأس المال أو الخروج منه | LEGAL-SHA +3 |

LEGAL-S4 n'a pas de relance `R` : ses cinq services sont déjà proposés.

### LEGAL-S5 — Situation · conformité, données et marque

- **FR :** Quelle situation vous ressemble le plus ?
- **AR :** أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Mon nom ou ma marque n'est pas déposé à l'OMPIC | اسمي أو علامتي غير مسجلة لدى المكتب المغربي للملكية الصناعية والتجارية | LEGAL-TRADEMARK +3 |
| b | Je collecte des données clients sans déclaration à la CNDP | أجمع معطيات الزبناء دون تصريح لدى اللجنة الوطنية لمراقبة حماية المعطيات | LEGAL-PRIVACY +3 |
| c | Mon activité demande une autorisation ou un agrément | نشاطي يتطلب ترخيصاً أو اعتماداً | LEGAL-LICENSE +3 ⚡ |
| d | Je ne sais pas quelles lois s'appliquent à mon activité | لا أعرف القوانين المطبقة على نشاطي | LEGAL-COMPLIANCE-AUDIT +3 |
| e | Quelqu'un copie mon nom, mon logo ou mes créations | شخص ما ينسخ اسمي أو شعاري أو إبداعاتي | LEGAL-TRADEMARK +2, LEGAL-IP-CONTRACT +1 ⚡ |

#### LEGAL-R5 — Relance « Aucune »

- **FR :** Et parmi ces situations ?
- **AR :** وماذا عن هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je cède ou j'achète un logiciel, une création ou un savoir-faire | أبيع أو أشتري برنامجاً أو إبداعاً أو خبرة | LEGAL-IP-CONTRACT +3 |
| b | Un grand client exige un code éthique ou une politique anticorruption | زبون كبير يشترط ميثاقاً أخلاقياً أو سياسة لمكافحة الرشوة | LEGAL-ETHICS +3 ⚡ |

#### LEGAL-C5 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Mon site collecte des noms, téléphones ou courriels | موقعي يجمع أسماء أو أرقام هواتف أو عناوين إلكترونية | LEGAL-PRIVACY +3 |
| b | J'ai reçu un contrôle d'une administration ces deux dernières années | خضعت لمراقبة من إدارة خلال السنتين الأخيرتين | LEGAL-COMPLIANCE-AUDIT +2 |

## 6. INS — Assurances

### INS-S1 — Situation · contrats d'assurance

- **FR :** Avec vos assurances, quelle situation vous ressemble le plus ?
- **AR :** في ما يخص تأميناتكم، أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je sais ce qui est couvert et le prix me paraît juste | أعرف ما هو مغطى والثمن يبدو لي مناسباً | INS-POLICY-AUDIT −2, INS-TENDER −2 |
| b | Je ne sais pas vraiment ce que couvrent mes contrats | لا أعرف حقاً ما تغطيه عقودي | INS-POLICY-AUDIT +3 |
| c | Je paie trop cher et voudrais comparer les assureurs | أؤدي كثيراً وأود مقارنة شركات التأمين | INS-TENDER +3 |
| d | J'ai eu un sinistre et l'assureur tarde ou refuse de payer | تعرضت لحادث وشركة التأمين تتأخر أو ترفض الأداء | INS-CLAIMS +3 ⚡ |
| e | Nous avons trop de sinistres et les primes augmentent | لدينا حوادث كثيرة والأقساط ترتفع | INS-PREVENTION +3, INS-CLAIMS +1 |

#### INS-R1 — Relance « Aucune »

- **FR :** Et parmi ces situations ?
- **AR :** وماذا عن هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je n'ai jamais fait le point sur tous les risques de mon entreprise | لم أقم أبداً بجرد كل مخاطر مقاولتي | INS-RISK-AUDIT +3, INS-MAP +1 |
| b | Je veux une vue claire des risques et de qui s'en occupe | أريد رؤية واضحة للمخاطر ومن يتكفل بها | INS-MAP +3 |

#### INS-C1 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je n'ai pas relu mes contrats d'assurance depuis plus de trois ans | لم أراجع عقود تأميني منذ أكثر من ثلاث سنوات | INS-POLICY-AUDIT +3 |
| b | Mes contrats sont chez plusieurs assureurs sans suivi | عقودي لدى عدة شركات تأمين دون تتبع | INS-POLICY-AUDIT +2, INS-TENDER +1 |

### INS-S2 — Situation · biens et activité

- **FR :** Que se passerait-il en cas d'incendie, de dégât des eaux ou de vol ?
- **AR :** ماذا سيحدث في حالة حريق أو تسرب مياه أو سرقة؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Nos locaux, machines et stocks sont bien assurés | مقراتنا وآلاتنا ومخزوننا مؤمّنة جيداً | INS-PROPERTY −2 |
| b | Nos locaux ou notre matériel ne sont pas assurés | مقراتنا أو معداتنا غير مؤمّنة | INS-PROPERTY +3 ⚡ |
| c | L'activité s'arrêterait et nous perdrions notre chiffre d'affaires | سيتوقف النشاط ونفقد رقم معاملاتنا | INS-BI +3 |
| d | Nos véhicules ne sont pas tous bien couverts | مركباتنا ليست كلها مغطاة جيداً | INS-FLEET +3 |
| e | Nous transportons des marchandises sans assurance | ننقل بضائع دون تأمين | INS-CARGO +3 |

### INS-S3 — Situation · responsabilités et personnes

- **FR :** Quelle situation vous ressemble le plus ?
- **AR :** أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Un client pourrait me reprocher une erreur dans mon travail | قد يحمّلني زبون مسؤولية خطأ في عملي | INS-PRO-LIAB +3 |
| b | Quelqu'un pourrait se blesser dans nos locaux ou sur nos chantiers | قد يُصاب شخص في مقراتنا أو أوراشنا | INS-GL +3 |
| c | Nos produits pourraient causer un dommage à un client | قد تسبب منتجاتنا ضرراً لزبون | INS-PRODUCT +3 |
| d | Mes salariés n'ont pas de couverture santé ou de prévoyance | أجرائي ليست لديهم تغطية صحية أو احتياط | INS-HEALTH +3, INS-LIFE +1 |
| e | Un salarié a eu un accident du travail | تعرض أجير لحادثة شغل | INS-WORK-ACC +3 ⚡ |

#### INS-R3 — Relance « Aucune »

- **FR :** Et parmi ces situations ?
- **AR :** وماذا عن هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | En cas de décès ou d'invalidité d'un salarié, sa famille ne serait pas protégée | في حالة وفاة أو عجز أجير لن تكون أسرته محمية | INS-LIFE +3 |
| b | Les dirigeants pourraient être poursuivis personnellement | قد يُتابَع المسيرون شخصياً | INS-DNO +3 |

#### INS-C3 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Un client ou un appel d'offres m'a demandé une attestation de responsabilité civile | زبون أو طلب عروض طلب مني شهادة تأمين المسؤولية المدنية | INS-PRO-LIAB +2, INS-GL +2 ⚡ |
| b | Nos salariés ne sont couverts que par la CNSS | أجراؤنا مغطّون فقط من طرف الصندوق الوطني للضمان الاجتماعي | INS-HEALTH +2, INS-LIFE +1 |

### INS-S4 — Situation · risques particuliers

- **FR :** Êtes-vous concerné par une de ces situations ?
- **AR :** هل تعنيكم إحدى هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Aucune de ces situations particulières | لا شيء من هذه الحالات الخاصة | INS-CONSTRUCTION −2, INS-CREDIT −2, INS-CYBER −2 |
| b | Nous construisons ou rénovons un bâtiment | نبني أو نرمم بناية | INS-CONSTRUCTION +3 |
| c | Un gros client pourrait ne pas nous payer et nous mettre en difficulté | قد لا يؤدي زبون كبير ويضعنا في صعوبة | INS-CREDIT +3 |
| d | Une attaque informatique pourrait bloquer notre activité | قد يعرقل هجوم معلوماتي نشاطنا | INS-CYBER +3 |

Visible : réponse b mise en tête pour `BTPI`.

## 7. Couverture des 40 services

| Service | Atteint par |
|---|---|
| LEGAL-CONTRACT-DRAFT | LEGAL-S1 c · LEGAL-C1 a |
| LEGAL-CONTRACT-REVIEW | A1 a · LEGAL-S1 b · LEGAL-C1 b |
| LEGAL-GTC | LEGAL-S1 c d e · LEGAL-C1 a |
| LEGAL-EMPLOYMENT | LEGAL-S2 b e |
| LEGAL-HR-DISPUTE | LEGAL-S2 c d |
| LEGAL-DEBT-RECOVERY | LEGAL-S3 b · LEGAL-C3 b |
| LEGAL-PRE-LITIGATION | A1 b · LEGAL-S3 b c · LEGAL-R3 b |
| LEGAL-LITIGATION | LEGAL-S2 d · LEGAL-S3 d · LEGAL-C3 a |
| LEGAL-LEASE | LEGAL-S3 e · LEGAL-R3 a · LEGAL-C3 c |
| LEGAL-CREATE | A1 c · LEGAL-S4 a |
| LEGAL-SHA | LEGAL-S4 b · LEGAL-C4 b |
| LEGAL-CORP-SECRETARY | LEGAL-S4 c · LEGAL-C4 a |
| LEGAL-FRANCHISE | LEGAL-S4 d |
| LEGAL-GOV | LEGAL-S4 e |
| LEGAL-TRADEMARK | LEGAL-S4 d · LEGAL-S5 a e |
| LEGAL-PRIVACY | LEGAL-S1 e · LEGAL-S5 b · LEGAL-C5 a |
| LEGAL-LICENSE | LEGAL-S5 c |
| LEGAL-COMPLIANCE-AUDIT | A1 d · LEGAL-S5 d · LEGAL-C5 b |
| LEGAL-IP-CONTRACT | LEGAL-S5 e · LEGAL-R5 a |
| LEGAL-ETHICS | LEGAL-R5 b |
| INS-POLICY-AUDIT | A1 e · INS-S1 b · INS-C1 a b |
| INS-TENDER | INS-S1 c · INS-C1 b |
| INS-CLAIMS | INS-S1 d e |
| INS-PREVENTION | INS-S1 e |
| INS-RISK-AUDIT | INS-R1 a |
| INS-MAP | INS-R1 a b |
| INS-PROPERTY | INS-S2 b |
| INS-BI | INS-S2 c |
| INS-FLEET | INS-S2 d |
| INS-CARGO | INS-S2 e |
| INS-PRO-LIAB | INS-S3 a · INS-C3 a |
| INS-GL | INS-S3 b · INS-C3 a |
| INS-PRODUCT | INS-S3 c |
| INS-HEALTH | INS-S3 d · INS-C3 b |
| INS-LIFE | INS-S3 d · INS-R3 a · INS-C3 b |
| INS-WORK-ACC | INS-S3 e |
| INS-DNO | INS-R3 b |
| INS-CONSTRUCTION | INS-S4 b |
| INS-CREDIT | INS-S4 c |
| INS-CYBER | INS-S4 d |

INS-S2 et INS-S4 n'ont pas de relance `R` : tous leurs services sont déjà proposés. Leur « Je ne sais pas » classe directement le sujet « À vérifier ».

## 8. Causes racines

| Cause | Besoin lié | Condition |
|---|---|---|
| LEGAL-CONTRACT-DRAFT | LEGAL-DEBT-RECOVERY | les deux détectés |
| LEGAL-PRE-LITIGATION | LEGAL-LITIGATION | sauf LEGAL-S3 = d |
| LEGAL-EMPLOYMENT | LEGAL-HR-DISPUTE | LEGAL-S2 = b et c |
| INS-RISK-AUDIT | INS-POLICY-AUDIT | les deux détectés |
| INS-PREVENTION | INS-CLAIMS | INS-S1 = e |

## 9. Ordre initial

- Départ LEGAL contrats : LEGAL-S1, LEGAL-S2, LEGAL-S3, LEGAL-S5, INS-S1.
- Départ LEGAL litiges : LEGAL-S3, LEGAL-S1, LEGAL-S2.
- Départ LEGAL sociétés : LEGAL-S4, LEGAL-S5, LEGAL-S1.
- Départ LEGAL conformité : LEGAL-S5, LEGAL-S1, LEGAL-S4.
- Départ INS : INS-S1, INS-S2, INS-S3, INS-S4, puis LEGAL-S1.

Le moteur réordonne ensuite selon la question qui départage le mieux les services en tête.
