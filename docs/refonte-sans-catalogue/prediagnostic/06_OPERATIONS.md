# Domaine — Achats, stocks, locaux et maintenance (LOG, BTP)

Règles communes : `00_REGLES_COMMUNES.md`. 40 services couverts (section 8).

## 1. Aiguillage

### OPS-A1 — Aiguillage

- **FR :** Quel sujet vous occupe le plus ?
- **AR :** أي موضوع يشغلكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Mes achats et mes fournisseurs | مشترياتي ومورديّ | Départ LOG, achats |
| b | Mon stock, mon entrepôt ou mes livraisons | مخزوني أو مستودعي أو عمليات التسليم | Départ LOG, stocks et transport |
| c | L'import ou l'export de marchandises | استيراد أو تصدير البضائع | Départ LOG, international ; LOG-IMPORT +1 |
| d | Construire, rénover ou aménager un local | بناء أو ترميم أو تهيئة مقر | Départ BTP, travaux |
| e | L'entretien, la sécurité ou l'énergie de mes locaux | صيانة مقراتي أو سلامتها أو طاقتها | Départ BTP, maintenance et énergie |

## 2. Score de départ selon le contexte

| Contexte | Effet |
|---|---|
| `COMM` | LOG-INVENTORY-OPT +1, LOG-FORECAST +1, LOG-ROUTE +1 |
| `IND`, `AGRO` | LOG-SUP-QUAL +1, LOG-FORECAST +1, BTP-MAINT +1, BTP-ENERGY-AUDIT +1 |
| `TRANS` | LOG-ROUTE +1, LOG-TRANS-TENDER +1, LOG-WMS +1 |
| `BTPI` | BTP-PM +1, BTP-QS +1, BTP-STRUCT +1 |
| `HORECA` | BTP-FITOUT +1, BTP-HVAC +1, BTP-FIRE +1, BTP-LANDSCAPE +1 |
| `SANTE` | BTP-HVAC +1, BTP-FIRE +1, BTP-MAINT +1 |
| `SERV` | LOG-WH-DESIGN exclu, LOG-WMS exclu, LOG-PICKING exclu, LOG-FORECAST exclu |
| `SOLO` | LOG-PROC-AUDIT exclu, LOG-E-PROC exclu, LOG-SOURCING-STRAT exclu, LOG-BCP exclu, BTP-MAINT exclu |
| `ME` | LOG-PROC-AUDIT +1, LOG-SPEND-ANALYSIS +1, LOG-BCP +1, BTP-MAINT +1 |

## 3. LOG — Achats et fournisseurs

### LOG-S1 — Situation · acheter

- **FR :** Pour vos achats, quelle situation vous ressemble le plus ?
- **AR :** في ما يخص مشترياتكم، أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | J'achète au bon prix auprès de fournisseurs fiables | أشتري بالثمن المناسب من موردين موثوقين | LOG-CONTRACT-NEG −2, LOG-SUPPLIER-SEARCH −2 |
| b | Je pense payer trop cher mes achats | أظن أنني أدفع ثمناً مرتفعاً لمشترياتي | LOG-CONTRACT-NEG +3, LOG-SPEND-ANALYSIS +1 |
| c | Je cherche de nouveaux fournisseurs | أبحث عن موردين جدد | LOG-SUPPLIER-SEARCH +3 |
| d | Mes fournisseurs livrent en retard ou avec des défauts | مورديّ يسلّمون متأخرين أو بعيوب | LOG-SUP-PERF +3, LOG-SUP-QUAL +1 |
| e | Je dois organiser un appel d'offres pour un gros achat | عليّ تنظيم طلب عروض لشراء كبير | LOG-TENDER +3 ⚡ |

#### LOG-R1 — Relance « Aucune »

- **FR :** Et parmi ces situations ?
- **AR :** وماذا عن هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je veux vérifier un nouveau fournisseur avant de travailler avec lui | أريد التحقق من مورد جديد قبل العمل معه | LOG-SUP-QUAL +3 |
| b | Chacun achète de son côté, sans règle commune | كل واحد يشتري من جهته دون قاعدة مشتركة | LOG-PROC-AUDIT +3, LOG-E-PROC +1 |
| c | Je dépends d'un seul fournisseur pour un produit clé | أعتمد على مورد واحد لمنتج أساسي | LOG-SOURCING-STRAT +3, LOG-BCP +1 |

#### LOG-C1 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je n'ai pas renégocié mes prix d'achat depuis plus d'un an | لم أعد التفاوض على أسعار مشترياتي منذ أكثر من سنة | LOG-CONTRACT-NEG +3 |
| b | Je ne sais pas combien je dépense par fournisseur | لا أعرف كم أنفق لدى كل مورد | LOG-SPEND-ANALYSIS +3 |
| c | Les commandes se font par téléphone ou WhatsApp sans trace | الطلبيات تتم عبر الهاتف أو واتساب دون أثر | LOG-E-PROC +3 |

## 4. LOG — Stocks, entrepôt et transport

### LOG-S2 — Situation · stock et livraisons

- **FR :** Pour votre stock et vos livraisons, quelle situation vous ressemble le plus ?
- **AR :** في ما يخص مخزونكم وعمليات التسليم، أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Le stock est maîtrisé et les livraisons arrivent à l'heure | المخزون متحكم فيه والتسليم يصل في وقته | LOG-INVENTORY-OPT −2, LOG-ROUTE −2 |
| b | Je manque souvent de produits ou j'en ai trop | ينقصني المنتوج غالباً أو لدي فائض منه | LOG-INVENTORY-OPT +3, LOG-FORECAST +1 |
| c | Je ne sais pas prévoir ce que je vais vendre | لا أعرف كيف أتوقع ما سأبيعه | LOG-FORECAST +3 |
| d | La préparation des commandes est lente ou pleine d'erreurs | تحضير الطلبيات بطيء أو مليء بالأخطاء | LOG-PICKING +3, LOG-WMS +1 |
| e | Mes livraisons coûtent cher ou arrivent en retard | عمليات التسليم مكلفة أو تصل متأخرة | LOG-ROUTE +3, LOG-TRANS-TENDER +1 |

#### LOG-R2 — Relance « Aucune »

- **FR :** Et parmi ces situations ?
- **AR :** وماذا عن هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Mon entrepôt est mal organisé ou trop petit | مستودعي سيئ التنظيم أو ضيق جداً | LOG-WH-DESIGN +3 |
| b | Je veux un logiciel pour gérer mon entrepôt | أريد برنامجاً لتدبير مستودعي | LOG-WMS +3 |
| c | Je veux changer de transporteur ou comparer les offres | أريد تغيير الناقل أو مقارنة العروض | LOG-TRANS-TENDER +3 |

#### LOG-C2 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | J'ai perdu des ventes faute de stock ce trimestre | خسرت مبيعات بسبب نقص المخزون هذا الفصل | LOG-INVENTORY-OPT +3, LOG-FORECAST +1 |
| b | Des produits périment ou dorment dans le stock | منتجات تنتهي صلاحيتها أو تبقى راكدة في المخزون | LOG-INVENTORY-OPT +3 |
| c | Des clients se plaignent de colis erronés ou en retard | زبناء يشتكون من طرود خاطئة أو متأخرة | LOG-PICKING +2, LOG-ROUTE +1 |

Visible : LOG-S2 masquée pour `SERV` sauf si OPS-A1 = b.

## 5. LOG — International, digitalisation et résilience

### LOG-S3 — Situation · international et continuité

- **FR :** Quelle situation vous ressemble le plus ?
- **AR :** أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Mes marchandises sont bloquées ou retardées en douane | بضائعي محجوزة أو متأخرة في الجمارك | LOG-CUSTOMS +3 ⚡ |
| b | Je veux commencer à importer ou exporter | أريد البدء في الاستيراد أو التصدير | LOG-IMPORT +3, LOG-CUSTOMS +1 |
| c | Je ne vois pas où en sont mes commandes et livraisons | لا أرى أين وصلت طلبياتي وعمليات التسليم | LOG-SC-DIGITAL +3 |
| d | Une rupture d'un fournisseur ou d'un transport bloquerait tout | انقطاع مورد أو نقل سيوقف كل شيء | LOG-BCP +3 |
| e | J'ai payé des pénalités ou des frais de douane imprévus | أديت غرامات أو رسوماً جمركية غير متوقعة | LOG-CUSTOMS +3 |

LOG-S3 n'a pas de relance `R` ni de constat `C` propres : « Aucune » clôt la catégorie, « Je ne sais pas » classe le sujet « À vérifier ».

## 6. BTP — Locaux et travaux

### BTP-S1 — Situation · travaux

- **FR :** Quel projet de travaux avez-vous ?
- **AR :** ما هو مشروع الأشغال الذي لديكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Aucun projet de travaux | لا يوجد أي مشروع أشغال | BTP-GC −2, BTP-RENOV −2, BTP-FITOUT −2 |
| b | Construire un bâtiment neuf | بناء بناية جديدة | BTP-GC +3, BTP-ARCH +1 |
| c | Rénover un bâtiment ou un local ancien | ترميم بناية أو مقر قديم | BTP-RENOV +3 |
| d | Aménager l'intérieur d'un bureau, d'un magasin ou d'un restaurant | تهيئة داخل مكتب أو متجر أو مطعم | BTP-FITOUT +3 |
| e | Refaire l'électricité, la plomberie ou la climatisation | إعادة الكهرباء أو الترصيص أو التكييف | BTP-ELEC +2, BTP-PLUMB +2, BTP-HVAC +2 |

#### BTP-P1 — Approfondissement (si BTP-S1 = e)

- **FR :** Quel est le problème principal ?
- **AR :** ما هو المشكل الرئيسي؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Pannes électriques, disjoncteurs qui sautent, installation ancienne | أعطال كهربائية أو قواطع تنقطع أو تجهيز قديم | BTP-ELEC +3 |
| b | Fuites, manque de pression, sanitaires à refaire | تسربات أو ضعف الضغط أو مرافق صحية يجب إصلاحها | BTP-PLUMB +3 |
| c | Trop chaud, trop froid ou air mal renouvelé | حرارة أو برودة مفرطة أو تهوية ضعيفة | BTP-HVAC +3 |

### BTP-S2 — Situation · préparer le projet

- **FR :** Où en est votre projet ?
- **AR :** أين وصل مشروعكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | J'ai une idée mais je ne sais pas si elle est faisable | لدي فكرة لكنني لا أعرف إن كانت قابلة للإنجاز | BTP-FEAS +3 |
| b | Il me faut des plans d'architecte | أحتاج تصاميم مهندس معماري | BTP-ARCH +3 |
| c | Il me faut un devis estimatif détaillé | أحتاج تقديراً مفصلاً للكلفة | BTP-QS +3 |
| d | Les travaux ont commencé et je n'arrive pas à suivre le chantier | بدأت الأشغال ولا أستطيع تتبع الورش | BTP-PM +3 ⚡ |
| e | Il me faut des études techniques (sol, structure, réseaux) | أحتاج دراسات تقنية (التربة، الهيكل، الشبكات) | BTP-STRUCT +1, BTP-GEO +1, BTP-MEP-DESIGN +1 |

Visible : posée si BTP-S1 = b, c ou d.

#### BTP-P2 — Approfondissement (si BTP-S2 = e)

- **FR :** Quelle étude vous a-t-on demandée ?
- **AR :** ما هي الدراسة المطلوبة منكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Une étude de sol | دراسة التربة | BTP-GEO +3 |
| b | Un calcul de structure, béton ou charpente | حساب الهيكل أو الخرسانة أو الهيكل الخشبي | BTP-STRUCT +3 |
| c | Les plans d'électricité, de plomberie et de climatisation | تصاميم الكهرباء والترصيص والتكييف | BTP-MEP-DESIGN +3 |

#### BTP-C2 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je n'ai pas encore de permis de construire | ليست لدي بعد رخصة البناء | BTP-ARCH +3 |
| b | J'ai reçu des devis très différents et je ne sais pas comparer | توصلت بعروض أسعار مختلفة جداً ولا أعرف كيف أقارنها | BTP-QS +3 |
| c | Le chantier a déjà dépassé le budget ou les délais | تجاوز الورش الميزانية أو الآجال | BTP-PM +3 ⚡ |

## 7. BTP — Maintenance, sécurité et énergie

### BTP-S3 — Situation · entretien et sécurité des locaux

- **FR :** Pour vos locaux, quelle situation vous ressemble le plus ?
- **AR :** في ما يخص مقراتكم، أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Tout est entretenu régulièrement | كل شيء يُصان بانتظام | BTP-MAINT −2 |
| b | On répare seulement quand ça casse | لا نصلح إلا عندما يتعطل شيء | BTP-MAINT +3 |
| c | Il y a des fissures, de l'humidité ou des doutes sur l'état du bâtiment | توجد تشققات أو رطوبة أو شكوك حول حالة البناية | BTP-INSPECTION +3 ⚡ |
| d | La protection incendie n'est pas aux normes ou a été signalée | الحماية من الحريق غير مطابقة أو تم التنبيه إليها | BTP-FIRE +3 ⚡ |
| e | Je veux sécuriser l'accès : alarme, badges, gardiennage électronique | أريد تأمين الدخول: إنذار، شارات، حراسة إلكترونية | BTP-SECURITY +3 |

#### BTP-R3 — Relance « Aucune »

- **FR :** Et parmi ces situations ?
- **AR :** وماذا عن هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | J'achète ou je loue un local et veux vérifier son état | أشتري أو أكتري مقراً وأريد التحقق من حالته | BTP-INSPECTION +3 |
| b | Je veux aménager un jardin, des extérieurs ou une piscine | أريد تهيئة حديقة أو فضاءات خارجية أو مسبح | BTP-LANDSCAPE +3 |

### BTP-S4 — Situation · énergie

- **FR :** Côté énergie, quelle situation vous ressemble le plus ?
- **AR :** في ما يخص الطاقة، أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Ma facture d'électricité est raisonnable | فاتورة الكهرباء لدي معقولة | BTP-ENERGY-AUDIT −2, BTP-SOLAR −2 |
| b | Ma facture d'électricité est trop élevée | فاتورة الكهرباء لدي مرتفعة جداً | BTP-ENERGY-AUDIT +3, BTP-SOLAR +1 |
| c | Je veux installer des panneaux solaires | أريد تركيب ألواح شمسية | BTP-SOLAR +3 |
| d | Un client ou un financeur me demande un bilan énergétique | زبون أو ممول يطلب مني تقييماً طاقياً | BTP-ENERGY-AUDIT +3 |

#### BTP-C4 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | La climatisation ou les machines tournent toute la journée | التكييف أو الآلات تشتغل طول اليوم | BTP-ENERGY-AUDIT +2, BTP-SOLAR +1 |
| b | J'ai un toit ou un terrain libre et ensoleillé | لدي سطح أو أرض فارغة ومشمسة | BTP-SOLAR +2 |

## 8. Couverture des 40 services

| Service | Atteint par |
|---|---|
| LOG-CONTRACT-NEG | LOG-S1 b · LOG-C1 a |
| LOG-SUPPLIER-SEARCH | LOG-S1 c |
| LOG-SUP-PERF | LOG-S1 d |
| LOG-SUP-QUAL | LOG-S1 d · LOG-R1 a |
| LOG-TENDER | LOG-S1 e |
| LOG-PROC-AUDIT | LOG-R1 b |
| LOG-SOURCING-STRAT | LOG-R1 c |
| LOG-SPEND-ANALYSIS | LOG-S1 b · LOG-C1 b |
| LOG-E-PROC | LOG-R1 b · LOG-C1 c |
| LOG-INVENTORY-OPT | LOG-S2 b · LOG-C2 a b |
| LOG-FORECAST | LOG-S2 b c · LOG-C2 a |
| LOG-PICKING | LOG-S2 d · LOG-C2 c |
| LOG-ROUTE | LOG-S2 e · LOG-C2 c |
| LOG-WH-DESIGN | LOG-R2 a |
| LOG-WMS | LOG-S2 d · LOG-R2 b |
| LOG-TRANS-TENDER | LOG-S2 e · LOG-R2 c |
| LOG-CUSTOMS | LOG-S3 a b e |
| LOG-IMPORT | A1 c · LOG-S3 b |
| LOG-SC-DIGITAL | LOG-S3 c |
| LOG-BCP | LOG-R1 c · LOG-S3 d |
| BTP-GC | BTP-S1 b |
| BTP-RENOV | BTP-S1 c |
| BTP-FITOUT | BTP-S1 d |
| BTP-ELEC | BTP-S1 e · BTP-P1 a |
| BTP-PLUMB | BTP-S1 e · BTP-P1 b |
| BTP-HVAC | BTP-S1 e · BTP-P1 c |
| BTP-FEAS | BTP-S2 a |
| BTP-ARCH | BTP-S1 b · BTP-S2 b · BTP-C2 a |
| BTP-QS | BTP-S2 c · BTP-C2 b |
| BTP-PM | BTP-S2 d · BTP-C2 c |
| BTP-GEO | BTP-S2 e · BTP-P2 a |
| BTP-STRUCT | BTP-S2 e · BTP-P2 b |
| BTP-MEP-DESIGN | BTP-S2 e · BTP-P2 c |
| BTP-MAINT | BTP-S3 b |
| BTP-INSPECTION | BTP-S3 c · BTP-R3 a |
| BTP-FIRE | BTP-S3 d |
| BTP-SECURITY | BTP-S3 e |
| BTP-LANDSCAPE | BTP-R3 b |
| BTP-ENERGY-AUDIT | BTP-S4 b d · BTP-C4 a |
| BTP-SOLAR | BTP-S4 b c · BTP-C4 a b |

## 9. Causes racines

| Cause | Besoin lié | Condition |
|---|---|---|
| LOG-SPEND-ANALYSIS | LOG-CONTRACT-NEG | les deux détectés |
| LOG-FORECAST | LOG-INVENTORY-OPT | les deux détectés |
| LOG-WH-DESIGN | LOG-PICKING | les deux détectés |
| BTP-FEAS | BTP-ARCH | les deux détectés |
| BTP-INSPECTION | BTP-RENOV | les deux détectés |
| BTP-ENERGY-AUDIT | BTP-SOLAR | sauf BTP-S4 = c |

Lien avec d'autres domaines : BTP-S1 b ou c propose aussi INS-CONSTRUCTION en besoin lié ; BTP-S3 e propose aussi IT-CCTV-IOT.

## 10. Ordre initial

- Départ LOG achats : LOG-S1, LOG-S2, LOG-S3.
- Départ LOG stocks et transport : LOG-S2, LOG-S1, LOG-S3.
- Départ LOG international : LOG-S3, LOG-S1, LOG-S2.
- Départ BTP travaux : BTP-S1, BTP-S2, BTP-S3, BTP-S4.
- Départ BTP maintenance et énergie : BTP-S3, BTP-S4, BTP-S1.

Le moteur réordonne ensuite selon la question qui départage le mieux les services en tête.
