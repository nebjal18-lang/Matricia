# Domaine — Comptabilité, impôts et trésorerie (ACC)

Règles communes : `00_REGLES_COMMUNES.md`. 20 services couverts (section 6).

## 1. Score de départ selon le contexte

| Contexte | Effet |
|---|---|
| `COMM`, `IND`, `AGRO` | ACC-INVENTORY +1, ACC-COSTING +1 |
| `SERV`, `SANTE` | ACC-INVENTORY exclu |
| `SOLO` | ACC-DUE-DIL exclu, ACC-MGMT-CONTROL exclu, ACC-AUDIT-PREP exclu |
| `TPE` | ACC-BOOKKEEPING +1 |
| `ME` | ACC-MGMT-CONTROL +1, ACC-AUDIT-PREP +1 |

## 2. Catégorie « Comptabilité, clôture et fiscalité »

### ACC-S1 — Situation · tenue des comptes

- **FR :** Où en est votre comptabilité aujourd'hui ?
- **AR :** أين وصلت محاسبتكم اليوم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Elle est à jour, quelqu'un la tient chaque mois | محاسبتنا محيّنة ويتولاها شخص كل شهر | ACC-CLEANUP −2, ACC-BOOKKEEPING −2 |
| b | Elle a plusieurs mois de retard | متأخرة بعدة أشهر | ACC-CLEANUP +3, ACC-BOOKKEEPING +1 |
| c | Personne ne s'en occupe vraiment | لا أحد يتولاها فعلياً | ACC-BOOKKEEPING +3, ACC-CLEANUP +1 |
| d | Je n'arrive pas à boucler la fin d'année ou le bilan | لا أستطيع إتمام إقفال آخر السنة أو الحصيلة | ACC-CLOSE +3, ACC-FS +2 |
| e | La banque ou un partenaire me demande des états financiers propres | البنك أو شريك يطلب منا قوائم مالية سليمة | ACC-FS +3, ACC-FUNDING +1 ⚡ |

### ACC-R1 — Relance « Aucune »

- **FR :** Et parmi ces situations ?
- **AR :** وماذا عن هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je change de comptable ou de cabinet | سأغيّر المحاسب أو المكتب | ACC-BOOKKEEPING +2, ACC-CLEANUP +1 |
| b | Mes comptes mensuels arrivent trop tard pour décider | حساباتي الشهرية تصل متأخرة لاتخاذ القرار | ACC-CLOSE +3 |
| c | J'ai des écarts que je ne sais pas expliquer entre banque et comptabilité | لدي فوارق لا أفسّرها بين البنك والمحاسبة | ACC-CLEANUP +3 |

### ACC-C1 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je reçois un bilan signé chaque année | أتوصل بحصيلة موقّعة كل سنة | ACC-CLEANUP −2, ACC-FS −2 |
| b | Je ne sais pas qui tient ma comptabilité | لا أعرف من يمسك محاسبتي | ACC-BOOKKEEPING +3 |
| c | Je garde mes factures dans des boîtes ou des dossiers non triés | أحتفظ بفواتيري في علب أو ملفات غير مرتبة | ACC-BOOKKEEPING +2, ACC-CLEANUP +2 |

### ACC-S2 — Situation · impôts et déclarations

- **FR :** Avec les impôts, quelle situation vous ressemble le plus ?
- **AR :** في ما يخص الضرائب، أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Tout part à temps et je suis serein | كل التصريحات تُودع في وقتها وأنا مطمئن | ACC-VAT −2, ACC-CORP-TAX −2 |
| b | Mes déclarations de TVA partent souvent en retard | تصريحات الضريبة على القيمة المضافة تتأخر غالباً | ACC-VAT +3 ⚡ |
| c | J'ai reçu un avis de vérification ou une lettre des impôts | توصلت بإشعار بالمراقبة أو برسالة من إدارة الضرائب | ACC-TAX-AUDIT +3 ⚡ |
| d | J'ai payé des pénalités ou des majorations | أديت غرامات أو زيادات | ACC-TAX-REVIEW +2, ACC-VAT +1, ACC-CORP-TAX +1 ⚡ |
| e | Je ne suis pas sûr d'être en règle | لست متأكداً من أنني في وضعية سليمة | ACC-TAX-REVIEW +3 |

### ACC-R2 — Relance « Aucune »

- **FR :** Et parmi ces situations ?
- **AR :** وماذا عن هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je dois préparer la déclaration annuelle d'impôt sur les sociétés | عليّ إعداد التصريح السنوي بالضريبة على الشركات | ACC-CORP-TAX +3 ⚡ |
| b | Je paie peut-être plus d'impôts que nécessaire | ربما أؤدي ضرائب أكثر من اللازم | ACC-TAX-REVIEW +3 |
| c | Mon activité a changé (nouveau produit, export, filiale) | تغيّر نشاطي (منتج جديد، تصدير، فرع) | ACC-TAX-REVIEW +2, ACC-CORP-TAX +1 |

### ACC-C2 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | J'ai reçu une relance de la DGI cette année | توصلت هذه السنة برسالة تذكير من المديرية العامة للضرائب | ACC-TAX-REVIEW +2, ACC-VAT +1 ⚡ |
| b | Je ne sais pas qui dépose mes déclarations | لا أعرف من يودع تصريحاتي | ACC-VAT +2, ACC-CORP-TAX +2 |
| c | Mon comptable dépose tout et m'envoie les accusés | محاسبي يودع كل شيء ويرسل لي وصولات الإيداع | ACC-VAT −2, ACC-CORP-TAX −2 |

## 3. Catégorie « Performance, coûts et trésorerie »

### ACC-S3 — Situation · argent et encaissements

- **FR :** Côté argent, quelle situation vous ressemble le plus ?
- **AR :** في ما يخص المال، أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je sais ce que j'aurai en banque dans un mois | أعرف ما سيكون في حسابي البنكي بعد شهر | ACC-TREASURY −2 |
| b | Les fins de mois sont tendues | نهايات الشهر صعبة | ACC-TREASURY +3 |
| c | Mes clients paient en retard ou pas du tout | زبنائي يؤدون متأخرين أو لا يؤدون | ACC-COLLECTION +3 |
| d | J'oublie des factures ou j'en fais avec des erreurs | أنسى بعض الفواتير أو أصدرها بأخطاء | ACC-INVOICING +3 |
| e | Je risque de ne pas pouvoir payer salaires ou fournisseurs | قد لا أستطيع أداء الأجور أو الموردين | ACC-TREASURY +3 ⚡ |

### ACC-P3 — Approfondissement (si ACC-TREASURY et ACC-COLLECTION sont à égalité)

- **FR :** D'où vient surtout la tension ?
- **AR :** من أين يأتي الضغط أساساً؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Des clients qui tardent à payer | من زبناء يتأخرون في الأداء | ACC-COLLECTION +2 |
| b | Des dépenses que je n'avais pas prévues | من مصاريف لم أتوقعها | ACC-TREASURY +2 |
| c | Des deux | من الاثنين معاً | ACC-TREASURY +1, ACC-COLLECTION +1 |

### ACC-R3 — Relance « Aucune »

- **FR :** Et parmi ces situations ?
- **AR :** وماذا عن هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je ne connais pas la marge de ce que je vends | لا أعرف هامش ربح ما أبيعه | ACC-COSTING +3 |
| b | Je n'ai pas de budget pour l'année | ليست لدي ميزانية للسنة | ACC-BUDGET +3 |
| c | Je n'ai pas de tableau de bord pour suivre mes chiffres | ليست لدي لوحة قيادة لتتبع أرقامي | ACC-MGMT-CONTROL +3 |

### ACC-C3 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Mon compte bancaire a été à découvert ces trois derniers mois | كان حسابي البنكي مكشوفاً خلال الأشهر الثلاثة الأخيرة | ACC-TREASURY +3 |
| b | J'ai des factures clients impayées depuis plus de 60 jours | لدي فواتير زبناء غير مؤداة منذ أكثر من 60 يوماً | ACC-COLLECTION +3 |
| c | Je ne sais pas combien mes clients me doivent | لا أعرف كم يدين لي زبنائي | ACC-COLLECTION +2, ACC-INVOICING +2 |

### ACC-S4 — Situation · rentabilité et pilotage

- **FR :** Pour piloter votre activité, quelle situation vous ressemble le plus ?
- **AR :** لتسيير نشاطكم، أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je connais ma marge par produit ou prestation | أعرف هامش ربحي حسب كل منتج أو خدمة | ACC-COSTING −2 |
| b | Je vends beaucoup mais il ne reste pas grand-chose | أبيع كثيراً لكن لا يتبقى إلا القليل | ACC-COSTING +3, ACC-MGMT-CONTROL +1 |
| c | Je fixe mes prix sans savoir ce qu'ils me coûtent | أحدد أسعاري دون معرفة كلفتها | ACC-COSTING +3 |
| d | Je découvre mes résultats seulement à la fin de l'année | لا أكتشف نتائجي إلا في آخر السنة | ACC-MGMT-CONTROL +3, ACC-BUDGET +1 |
| e | Je dois préparer un budget ou des prévisions | عليّ إعداد ميزانية أو توقعات | ACC-BUDGET +3 |

Visible : masquée pour `SOLO` si ACC-S3 = a.

## 4. Catégorie « Financement, audit et transaction »

### ACC-S5 — Situation · projets

- **FR :** Avez-vous un de ces projets dans les prochains mois ?
- **AR :** هل لديكم أحد هذه المشاريع خلال الأشهر القادمة؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Aucun projet de ce type | لا يوجد مشروع من هذا النوع | ACC-FUNDING −2, ACC-FIN-MODEL −2, ACC-DUE-DIL −2 |
| b | Demander un crédit ou un financement | طلب قرض أو تمويل | ACC-FUNDING +3, ACC-FIN-MODEL +1 |
| c | Convaincre un investisseur ou un associé | إقناع مستثمر أو شريك | ACC-FIN-MODEL +3, ACC-FUNDING +1 |
| d | Acheter une entreprise ou en vendre une partie | شراء مقاولة أو بيع جزء منها | ACC-DUE-DIL +3 |
| e | Un audit ou un commissaire aux comptes arrive | تدقيق أو مراقب حسابات قادم | ACC-AUDIT-PREP +3 ⚡ |

### ACC-R5 — Relance « Aucune »

- **FR :** Et parmi ces situations ?
- **AR :** وماذا عن هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je lance une nouvelle activité et dois chiffrer le projet | أطلق نشاطاً جديداً وعليّ تقدير كلفة المشروع | ACC-FIN-MODEL +3 |
| b | Je réponds à un appel à projets ou un programme de soutien | أترشح لطلب مشاريع أو برنامج دعم | ACC-FUNDING +3 |
| c | Un actionnaire demande des comptes vérifiés | مساهم يطلب حسابات مدققة | ACC-AUDIT-PREP +3 |

### ACC-C5 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Ma banque m'a demandé un dossier ou un business plan | طلب مني البنك ملفاً أو مخطط أعمال | ACC-FUNDING +3 ⚡ |
| b | Un partenaire veut examiner mes comptes avant de s'engager | شريك يريد فحص حساباتي قبل الالتزام | ACC-DUE-DIL +2, ACC-AUDIT-PREP +1 |

## 5. Catégorie « Systèmes financiers et opérations spécialisées »

### ACC-S6 — Situation · outils et stock

- **FR :** Comment tenez-vous vos chiffres au quotidien ?
- **AR :** كيف تتابعون أرقامكم يومياً؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Avec un logiciel de gestion qui me convient | ببرنامج تسيير يناسبني | ACC-SOFTWARE −2 |
| b | Avec Excel ou sur papier | بإكسل أو على الورق | ACC-SOFTWARE +3 |
| c | Mon logiciel actuel ne suit plus | برنامجي الحالي لم يعد كافياً | ACC-SOFTWARE +3 |
| d | Mon stock ne correspond pas à ce que dit la comptabilité | مخزوني لا يطابق ما تقوله المحاسبة | ACC-INVENTORY +3 |
| e | Je dois faire un inventaire de fin d'année | عليّ إجراء جرد آخر السنة | ACC-INVENTORY +3 ⚡ |

Visible : réponses d et e masquées pour `SERV` et `SANTE`.

### ACC-C6 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je ressaisis les mêmes chiffres dans plusieurs fichiers | أعيد إدخال نفس الأرقام في عدة ملفات | ACC-SOFTWARE +3 |
| b | Je n'ai pas compté mon stock depuis plus d'un an | لم أحصِ مخزوني منذ أكثر من سنة | ACC-INVENTORY +3 |

ACC-S6 n'a pas de relance `R` : ses deux services sont déjà proposés.

## 6. Couverture des 20 services

| Service | Atteint par |
|---|---|
| ACC-BOOKKEEPING | S1 b c · R1 a · C1 b c |
| ACC-CLEANUP | S1 b c · R1 a c · C1 c |
| ACC-CLOSE | S1 d · R1 b |
| ACC-FS | S1 d e · C1 a |
| ACC-CORP-TAX | S2 d · R2 a c · C2 b |
| ACC-TAX-AUDIT | S2 c |
| ACC-TAX-REVIEW | S2 d e · R2 b c · C2 a |
| ACC-VAT | S2 b d · C2 a b |
| ACC-TREASURY | S3 b e · P3 b · C3 a |
| ACC-COLLECTION | S3 c · P3 a · C3 b c |
| ACC-INVOICING | S3 d · C3 c |
| ACC-COSTING | S4 b c · R3 a |
| ACC-BUDGET | S4 d e · R3 b |
| ACC-MGMT-CONTROL | S4 b d · R3 c |
| ACC-FUNDING | S1 e · S5 b c · R5 b · C5 a |
| ACC-FIN-MODEL | S5 b c · R5 a |
| ACC-DUE-DIL | S5 d · C5 b |
| ACC-AUDIT-PREP | S5 e · R5 c · C5 b |
| ACC-SOFTWARE | S6 b c · C6 a |
| ACC-INVENTORY | S6 d e · C6 b |

## 7. Causes racines

| Cause | Besoin lié | Condition |
|---|---|---|
| ACC-CLEANUP | ACC-TAX-REVIEW | les deux détectés |
| ACC-BOOKKEEPING | ACC-VAT | les deux détectés |
| ACC-INVOICING | ACC-COLLECTION | les deux détectés |
| ACC-COLLECTION | ACC-TREASURY | les deux détectés |
| ACC-COSTING | ACC-TREASURY | ACC-S4 = b |
| ACC-FS | ACC-FUNDING | ACC-S1 = e |

## 8. Ordre initial

S1, S3, S2, S4, S5, S6. Le moteur réordonne ensuite selon la question qui départage le mieux les services en tête.
