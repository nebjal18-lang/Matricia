# Domaine — Trouver et fidéliser des clients (SALES, COM)

Règles communes : `00_REGLES_COMMUNES.md`. 40 services couverts (section 8).

## 1. Aiguillage

### CLI-A1 — Aiguillage

- **FR :** Quel est votre souci principal avec vos clients ?
- **AR :** ما هو انشغالكم الرئيسي في ما يخص زبناءكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je n'ai pas assez de clients ou de demandes | ليس لدي ما يكفي من الزبناء أو الطلبات | Départ SALES ; SALES-LEADGEN +1 |
| b | J'ai des contacts mais je conclus peu de ventes | لدي اتصالات لكنني أبرم صفقات قليلة | Départ SALES ; SALES-PROCESS +1 |
| c | On ne me connaît pas, mon image ne reflète pas ce que je vaux | لا يعرفني الناس وصورتي لا تعكس قيمتي | Départ COM ; COM-BRAND +1 |
| d | Je ne sais pas quoi publier ni où communiquer | لا أعرف ماذا أنشر ولا أين أتواصل | Départ COM ; COM-SOCIAL-STRAT +1 |
| e | Mes clients ne reviennent pas ou se plaignent | زبنائي لا يعودون أو يشتكون | Départ SALES, catégorie expérience client ; SALES-LOYALTY +1 |

Les deux bibliothèques restent ouvertes : l'aiguillage choisit seulement la première question.

## 2. Score de départ selon le contexte

| Contexte | Effet |
|---|---|
| `COMM`, `HORECA` | SALES-LOYALTY +1, COM-SOCIAL-STRAT +1, COM-PHOTO +1 |
| `IND`, `AGRO` | SALES-CHANNEL +1, SALES-EXPORT +1 |
| `SERV` | SALES-LEADGEN +1, COM-SEO +1 |
| `BTPI` | SALES-TENDER +1, COM-PHOTO +1 |
| `SOLO` | SALES-ORG exclu, SALES-KAM exclu, SALES-CRM-IMPL exclu, COM-MEDIA exclu, COM-PR exclu |
| `ME` | SALES-ORG +1, SALES-KAM +1, COM-MKT-STRAT +1 |

## 3. SALES — Catégorie « Stratégie de marché et processus commercial »

### SALES-S1 — Situation · vendre

- **FR :** Quand vous vendez, quelle situation vous ressemble le plus ?
- **AR :** عندما تبيعون، أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Nous suivons chaque affaire et savons ce que nous allons signer | نتابع كل صفقة ونعرف ما سنوقعه | SALES-PIPELINE −2, SALES-PROCESS −2 |
| b | Chaque commercial vend à sa façon, sans méthode commune | كل بائع يبيع بطريقته دون منهجية مشتركة | SALES-PROCESS +3 |
| c | Je ne sais pas combien je vais vendre le mois prochain | لا أعرف كم سأبيع الشهر المقبل | SALES-PIPELINE +3 |
| d | Je ne sais pas si mes prix sont trop hauts ou trop bas | لا أعرف إن كانت أسعاري مرتفعة أو منخفضة جداً | SALES-PRICING +3 |
| e | Je perds la plupart des appels d'offres auxquels je réponds | أخسر أغلب طلبات العروض التي أشارك فيها | SALES-TENDER +3 |

### SALES-R1 — Relance « Aucune »

- **FR :** Et parmi ces situations ?
- **AR :** وماذا عن هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Je lance un nouveau produit ou j'entre sur un nouveau marché | أطلق منتجاً جديداً أو أدخل سوقاً جديدة | SALES-GTM +3, SALES-MARKET-RESEARCH +1 |
| b | Je ne connais pas bien mes clients ni mes concurrents | لا أعرف جيداً زبنائي ولا منافسيّ | SALES-MARKET-RESEARCH +3 |
| c | Mes ventes baissent et je ne sais pas pourquoi | مبيعاتي تنخفض ولا أعرف السبب | SALES-AUDIT +3 |

### SALES-C1 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Mon chiffre d'affaires a baissé sur les 12 derniers mois | انخفض رقم معاملاتي خلال 12 شهراً الأخيرة | SALES-AUDIT +3 |
| b | Je n'ai pas changé mes prix depuis plus de deux ans | لم أغيّر أسعاري منذ أكثر من سنتين | SALES-PRICING +2 |
| c | Je n'ai pas de liste de mes affaires en cours | ليست لدي لائحة بصفقاتي الجارية | SALES-PIPELINE +3 |

## 4. SALES — Catégorie « CRM, automatisation et acquisition »

### SALES-S2 — Situation · trouver des prospects

- **FR :** Pour trouver de nouveaux clients, quelle situation vous ressemble le plus ?
- **AR :** لإيجاد زبناء جدد، أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | J'ai assez de demandes entrantes | لدي ما يكفي من الطلبات الواردة | SALES-LEADGEN −2, SALES-TELEMARKETING −2 |
| b | Je dépends du bouche-à-oreille et ça ne suffit plus | أعتمد على التوصية الشفهية ولم تعد كافية | SALES-LEADGEN +3 |
| c | Je n'ai personne pour appeler les prospects et prendre des rendez-vous | ليس لدي من يتصل بالزبناء المحتملين ويحدد المواعيد | SALES-TELEMARKETING +3 |
| d | Mes équipes ne savent pas quoi dire pour convaincre | فرقي لا تعرف ماذا تقول للإقناع | SALES-SCRIPTS +3, SALES-TRAIN +1 |
| e | Mes contacts sont dans des carnets, des téléphones ou Excel | اتصالاتي في دفاتر وهواتف أو إكسل | SALES-CRM-IMPL +3 |

### SALES-R2 — Relance « Aucune »

- **FR :** Et parmi ces situations ?
- **AR :** وماذا عن هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Nous relançons les prospects à la main et en oublions | نتابع الزبناء المحتملين يدوياً وننسى بعضهم | SALES-SALES-AUTO +3 |
| b | Nous avons un outil client mais personne ne l'utilise vraiment | لدينا أداة لتدبير الزبناء لكن لا أحد يستعملها فعلاً | SALES-CRM-IMPL +3 |

### SALES-C2 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | La plupart de mes clients viennent de recommandations | أغلب زبنائي يأتون عبر التوصيات | SALES-LEADGEN +2 |
| b | Quand un commercial part, ses contacts partent avec lui | عندما يغادر بائع تغادر معه اتصالاته | SALES-CRM-IMPL +3 |

## 5. SALES — Catégorie « Expérience, fidélisation et service client »

### SALES-S3 — Situation · garder ses clients

- **FR :** Avec vos clients actuels, quelle situation vous ressemble le plus ?
- **AR :** مع زبنائكم الحاليين، أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Ils reviennent régulièrement et sont satisfaits | يعودون بانتظام وهم راضون | SALES-LOYALTY −2, SALES-CUSTOMER-SERVICE −2 |
| b | Ils achètent une fois et ne reviennent pas | يشترون مرة واحدة ولا يعودون | SALES-LOYALTY +3, SALES-CX-MAP +1 |
| c | Nous recevons beaucoup de plaintes ou de mauvais avis | نتلقى شكاوى كثيرة أو تقييمات سيئة | SALES-CUSTOMER-SERVICE +3, SALES-CX-MAP +1 ⚡ |
| d | Les clients attendent trop longtemps une réponse | ينتظر الزبناء طويلاً للحصول على رد | SALES-CUSTOMER-SERVICE +3 |
| e | Je ne sais pas pourquoi certains clients nous quittent | لا أعرف لماذا يغادرنا بعض الزبناء | SALES-CX-MAP +3 |

### SALES-C3 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Nous ne demandons jamais leur avis à nos clients | لا نطلب أبداً رأي زبنائنا | SALES-CX-MAP +2 |
| b | Nous n'avons aucun avantage pour les clients fidèles | ليست لدينا أي امتيازات للزبناء الأوفياء | SALES-LOYALTY +2 |
| c | Personne n'est chargé de répondre aux réclamations | لا أحد مكلف بالرد على الشكايات | SALES-CUSTOMER-SERVICE +3 |

SALES-S3 n'a pas de relance `R` : ses trois services sont déjà proposés.

## 6. SALES — Catégorie « Organisation commerciale, canaux et export »

### SALES-S4 — Situation · équipe et canaux de vente

- **FR :** Pour développer vos ventes, quel projet vous parle le plus ?
- **AR :** لتطوير مبيعاتكم، أي مشروع يعنيكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Vendre à l'étranger | البيع في الخارج | SALES-EXPORT +3 |
| b | Vendre par des distributeurs, revendeurs ou partenaires | البيع عبر موزعين أو بائعين أو شركاء | SALES-CHANNEL +3 |
| c | Recruter ou réorganiser mon équipe commerciale | توظيف أو إعادة تنظيم فريقي التجاري | SALES-ORG +3 |
| d | Former mes vendeurs | تكوين بائعيّ | SALES-TRAIN +3 |
| e | Mieux gérer mes quelques gros clients | تدبير أفضل لبعض زبنائي الكبار | SALES-KAM +3 |

Visible : réponses c, d et e masquées pour `SOLO`.

### SALES-C4 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Plus de la moitié de mon chiffre vient de deux ou trois clients | أكثر من نصف رقم معاملاتي يأتي من زبونين أو ثلاثة | SALES-KAM +3 ⚡ |
| b | Des clients étrangers m'ont déjà contacté | سبق أن اتصل بي زبناء أجانب | SALES-EXPORT +2 |
| c | Mes vendeurs n'atteignent pas leurs objectifs | بائعيّ لا يحققون أهدافهم | SALES-TRAIN +2, SALES-ORG +1 |

SALES-S4 n'a pas de relance `R` : ses cinq services sont déjà proposés.

## 7. COM — Communication

### COM-S1 — Situation · image et marque

- **FR :** Quelle phrase décrit le mieux votre image ?
- **AR :** أي عبارة تصف صورتكم بشكل أفضل؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Notre image est claire et reconnue | صورتنا واضحة ومعروفة | COM-BRAND −2, COM-VISUAL-ID −2 |
| b | Notre logo et nos supports font amateur | شعارنا ودعاماتنا تبدو غير احترافية | COM-VISUAL-ID +3, COM-GRAPHIC +1 |
| c | On ne comprend pas bien ce qui nous différencie | لا يُفهم جيداً ما يميزنا | COM-BRAND +3 |
| d | Nous cherchons un nom pour l'entreprise ou un produit | نبحث عن اسم للمقاولة أو لمنتج | COM-NAMING +3 |
| e | Nous communiquons au coup par coup, sans plan | نتواصل حسب المناسبات دون خطة | COM-MKT-STRAT +3 |

#### COM-C1 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Notre logo a été fait rapidement, sans professionnel | صُمم شعارنا بسرعة ودون مختص | COM-VISUAL-ID +3 |
| b | Nos supports n'ont pas tous les mêmes couleurs ni le même style | دعاماتنا ليست كلها بنفس الألوان ولا نفس الأسلوب | COM-VISUAL-ID +2, COM-GRAPHIC +1 |
| c | Nous n'avons pas de budget communication défini | ليست لدينا ميزانية تواصل محددة | COM-MKT-STRAT +2 |

COM-S1 n'a pas de relance `R` : ses quatre services sont déjà proposés.

### COM-S2 — Situation · internet et réseaux sociaux

- **FR :** Sur Internet, quelle situation vous ressemble le plus ?
- **AR :** على الإنترنت، أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Nous sommes actifs et cela nous apporte des clients | نحن نشيطون وهذا يجلب لنا زبناء | COM-SOCIAL-STRAT −2, COM-COMMUNITY −2 |
| b | Nos pages existent mais personne ne les anime | صفحاتنا موجودة لكن لا أحد ينشطها | COM-COMMUNITY +3 |
| c | Nous publions sans savoir quoi dire ni pour qui | ننشر دون أن نعرف ماذا نقول ولمن | COM-SOCIAL-STRAT +3, COM-CONTENT-PLAN +1 |
| d | On ne nous trouve pas sur Google | لا يجدنا الناس على غوغل | COM-SEO +3 |
| e | Nous voulons faire de la publicité payante en ligne | نريد القيام بإشهار مدفوع على الإنترنت | COM-DIGITAL-ADS +3 |

#### COM-R2 — Relance « Aucune »

- **FR :** Et parmi ces situations ?
- **AR :** وماذا عن هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Nous avons une liste de clients mais ne leur écrivons jamais | لدينا لائحة زبناء لكننا لا نراسلهم أبداً | COM-EMAIL +3 |
| b | Nous voulons passer à la radio, la télévision ou l'affichage | نريد الظهور في الإذاعة أو التلفزة أو الملصقات | COM-MEDIA +3 |
| c | Nous voulons travailler avec des influenceurs | نريد العمل مع مؤثرين | COM-INFLUENCE +3 |

#### COM-C2 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Notre dernière publication date de plus d'un mois | آخر منشور لنا يعود لأكثر من شهر | COM-COMMUNITY +3 |
| b | En cherchant notre métier et notre ville sur Google, nous n'apparaissons pas | عند البحث عن مهنتنا ومدينتنا في غوغل لا نظهر | COM-SEO +3 |
| c | Nous avons payé de la publicité sans voir de résultat | دفعنا ثمن إشهار دون رؤية نتيجة | COM-DIGITAL-ADS +2, COM-SOCIAL-STRAT +1 |

### COM-S3 — Situation · contenus et visuels

- **FR :** Pour vos contenus, de quoi avez-vous le plus besoin ?
- **AR :** في ما يخص محتواكم، ما الذي تحتاجونه أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | De belles photos de nos produits, locaux ou équipes | صور جميلة لمنتجاتنا أو مقراتنا أو فرقنا | COM-PHOTO +3 |
| b | Une vidéo de présentation ou publicitaire | فيديو تقديمي أو إشهاري | COM-VIDEO +3, COM-MOTION +1 |
| c | Des textes pour notre site, nos brochures ou nos offres | نصوص لموقعنا أو مطوياتنا أو عروضنا | COM-COPY +3 |
| d | Des brochures, catalogues ou supports de vente | مطويات أو كتالوجات أو دعامات للبيع | COM-GRAPHIC +3 |
| e | Un planning de ce que nous allons publier | برنامج لما سننشره | COM-CONTENT-PLAN +3 |

#### COM-R3 — Relance « Aucune »

- **FR :** Et parmi ces situations ?
- **AR :** وماذا عن هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Une animation pour expliquer notre service simplement | رسوم متحركة لشرح خدمتنا ببساطة | COM-MOTION +3 |
| b | Des enseignes, panneaux ou impressions pour nos locaux | لافتات أو لوحات أو مطبوعات لمقراتنا | COM-PRINT-SIGN +3 |

### COM-S4 — Situation · événements et notoriété

- **FR :** Avez-vous un de ces projets ?
- **AR :** هل لديكم أحد هذه المشاريع؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Aucun projet de ce type | لا يوجد مشروع من هذا النوع | COM-EVENT −2, COM-PR −2 |
| b | Organiser un lancement, un salon ou un événement | تنظيم إطلاق أو معرض أو حدث | COM-EVENT +3, COM-PRINT-SIGN +1 |
| c | Faire parler de nous dans la presse | أن تتحدث عنا الصحافة | COM-PR +3 |
| d | Gérer une mauvaise publicité ou une crise | تدبير سمعة سيئة أو أزمة | COM-PR +3 ⚡ |
| e | Ouvrir un magasin ou un local qui doit attirer l'œil | فتح متجر أو مقر يجب أن يلفت الانتباه | COM-PRINT-SIGN +3 |

Visible : masquée pour `SOLO` si CLI-A1 = a ou b.

## 8. Couverture des 40 services

| Service | Atteint par |
|---|---|
| SALES-PIPELINE | S1 c · C1 c |
| SALES-PROCESS | A1 b · S1 b |
| SALES-PRICING | S1 d · C1 b |
| SALES-TENDER | S1 e |
| SALES-GTM | R1 a |
| SALES-MARKET-RESEARCH | R1 a b |
| SALES-AUDIT | R1 c · C1 a |
| SALES-LEADGEN | A1 a · S2 b · C2 a |
| SALES-TELEMARKETING | S2 c |
| SALES-SCRIPTS | S2 d |
| SALES-CRM-IMPL | S2 e · R2 b · C2 b |
| SALES-SALES-AUTO | R2 a |
| SALES-LOYALTY | A1 e · S3 b · C3 b |
| SALES-CUSTOMER-SERVICE | S3 c d · C3 c |
| SALES-CX-MAP | S3 b c e · C3 a |
| SALES-EXPORT | S4 a · C4 b |
| SALES-CHANNEL | S4 b |
| SALES-ORG | S4 c · C4 c |
| SALES-TRAIN | S2 d · S4 d · C4 c |
| SALES-KAM | S4 e · C4 a |
| COM-BRAND | A1 c · COM-S1 c |
| COM-VISUAL-ID | COM-S1 b · COM-C1 a b |
| COM-NAMING | COM-S1 d |
| COM-MKT-STRAT | COM-S1 e · COM-C1 c |
| COM-COMMUNITY | COM-S2 b · COM-C2 a |
| COM-SOCIAL-STRAT | A1 d · COM-S2 c · COM-C2 c |
| COM-SEO | COM-S2 d · COM-C2 b |
| COM-DIGITAL-ADS | COM-S2 e · COM-C2 c |
| COM-EMAIL | COM-R2 a |
| COM-MEDIA | COM-R2 b |
| COM-INFLUENCE | COM-R2 c |
| COM-PHOTO | COM-S3 a |
| COM-VIDEO | COM-S3 b |
| COM-COPY | COM-S3 c |
| COM-GRAPHIC | COM-S1 b · COM-S3 d · COM-C1 b |
| COM-CONTENT-PLAN | COM-S2 c · COM-S3 e |
| COM-MOTION | COM-S3 b · COM-R3 a |
| COM-PRINT-SIGN | COM-R3 b · COM-S4 b e |
| COM-EVENT | COM-S4 b |
| COM-PR | COM-S4 c d |

## 9. Causes racines

| Cause | Besoin lié | Condition |
|---|---|---|
| SALES-MARKET-RESEARCH | SALES-GTM | les deux détectés |
| SALES-PROCESS | SALES-PIPELINE | les deux détectés |
| SALES-CRM-IMPL | SALES-SALES-AUTO | les deux détectés |
| SALES-CX-MAP | SALES-LOYALTY | les deux détectés |
| COM-BRAND | COM-VISUAL-ID | les deux détectés |
| COM-MKT-STRAT | COM-SOCIAL-STRAT | les deux détectés |
| COM-SOCIAL-STRAT | COM-COMMUNITY | les deux détectés |

## 10. Ordre initial

- Départ SALES : S2, S1, S3, S4, puis COM-S2, COM-S1.
- Départ COM : COM-S1, COM-S2, COM-S3, COM-S4, puis SALES-S2.
- Départ expérience client (A1 = e) : S3, S1, S2.

Le moteur réordonne ensuite selon la question qui départage le mieux les services en tête.
