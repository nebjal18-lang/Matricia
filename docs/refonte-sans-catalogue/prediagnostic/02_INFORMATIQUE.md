# Domaine — Informatique, données et cybersécurité (IT)

Règles communes : `00_REGLES_COMMUNES.md`. 20 services couverts (section 6).

## 1. Score de départ selon le contexte

| Contexte | Effet |
|---|---|
| `COMM` | IT-ECOMMERCE +1, IT-ERP-CRM +1 |
| `HORECA`, `SANTE` | IT-VOIP +1, IT-CCTV-IOT +1 |
| `IND`, `TRANS`, `AGRO` | IT-CCTV-IOT +1, IT-ERP-CRM +1 |
| `SOLO` | IT-ARCHI exclu, IT-SOC-MDR exclu, IT-NETWORK exclu, IT-VOIP exclu, IT-BCP-DRP exclu |
| `TPE` | IT-M365 +1, IT-WEB-SHOWCASE +1 |
| `ME` | IT-ARCHI +1, IT-SOC-MDR +1, IT-BCP-DRP +1 |

## 2. Catégorie « Cybersécurité, sauvegarde et continuité »

### IT-S1 — Situation · sécurité et données

- **FR :** Côté sécurité de vos données, quelle situation vous ressemble le plus ?
- **AR :** في ما يخص أمن بياناتكم، أي حالة تشبه وضعكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Nos données sont sauvegardées et nous avons déjà testé leur récupération | بياناتنا محفوظة احتياطياً وسبق أن جرّبنا استرجاعها | IT-BACKUP −2 |
| b | Nous n'avons pas de vraie sauvegarde | ليست لدينا نسخ احتياطية حقيقية | IT-BACKUP +3 |
| c | Nous avons été piratés, rançonnés ou victimes d'un virus | تعرضنا لقرصنة أو ابتزاز أو فيروس | IT-SOC-MDR +3, IT-CYBER-AUDIT +2, IT-BACKUP +1 ⚡ |
| d | Nous recevons des courriels suspects et craignons une attaque | نتلقى رسائل مشبوهة ونخشى هجوماً | IT-CYBER-AUDIT +3, IT-FIREWALL +1 |
| e | Si nos ordinateurs s'arrêtent, toute l'activité s'arrête | إذا توقفت حواسيبنا يتوقف النشاط كله | IT-BCP-DRP +3, IT-BACKUP +1 |

### IT-R1 — Relance « Aucune »

- **FR :** Et parmi ces situations ?
- **AR :** وماذا عن هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Un client ou un partenaire exige un test de sécurité de notre site ou application | زبون أو شريك يشترط اختبار أمن موقعنا أو تطبيقنا | IT-PENTEST +3 ⚡ |
| b | Personne ne surveille ce qui se passe sur notre réseau | لا أحد يراقب ما يجري في شبكتنا | IT-SOC-MDR +3 |
| c | Nous voulons savoir où nous en sommes en sécurité | نريد معرفة مستوى أمننا | IT-CYBER-AUDIT +3 |

### IT-C1 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Nos fichiers importants sont sur un seul ordinateur ou une clé USB | ملفاتنا المهمة على حاسوب واحد أو مفتاح USB | IT-BACKUP +3 |
| b | Tout le monde utilise le même mot de passe ou un mot de passe simple | الجميع يستعمل نفس كلمة المرور أو كلمة مرور بسيطة | IT-CYBER-AUDIT +2, IT-FIREWALL +1 |
| c | Nous avons perdu des données ces 12 derniers mois | فقدنا بيانات خلال 12 شهراً الأخيرة | IT-BACKUP +2, IT-BCP-DRP +1 |

## 3. Catégorie « Infrastructure, cloud et communications »

### IT-S2 — Situation · équipements et réseau

- **FR :** Au quotidien, qu'est-ce qui vous gêne le plus avec votre informatique ?
- **AR :** في العمل اليومي، ما الذي يزعجكم أكثر في معلومياتكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Rien de particulier, tout fonctionne | لا شيء خاص، كل شيء يعمل | IT-NETWORK −2, IT-M365 −2 |
| b | Internet ou le Wi-Fi est lent ou coupe souvent | الإنترنت أو الويفي بطيء أو ينقطع كثيراً | IT-NETWORK +3 |
| c | Nous emménageons ou ouvrons un nouveau local | سننتقل أو نفتح مقراً جديداً | IT-NETWORK +3, IT-VOIP +1, IT-FIREWALL +1 |
| d | Nos fichiers et courriels sont éparpillés, difficile de travailler à plusieurs | ملفاتنا ورسائلنا متفرقة ويصعب العمل الجماعي | IT-M365 +3 |
| e | Nos clients n'arrivent pas à nous joindre au téléphone | زبناؤنا لا يستطيعون الاتصال بنا هاتفياً | IT-VOIP +3 |

### IT-R2 — Relance « Aucune »

- **FR :** Et parmi ces situations ?
- **AR :** وماذا عن هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Notre serveur est vieux et nous pensons passer au cloud | خادمنا قديم ونفكر في الانتقال إلى السحابة | IT-CLOUD-MIG +3 |
| b | Notre réseau n'est pas protégé par un pare-feu | شبكتنا غير محمية بجدار ناري | IT-FIREWALL +3 |
| c | Nous voulons un standard ou un centre d'appels | نريد بدالة أو مركز اتصال | IT-VOIP +3 |

### IT-C2 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Nous utilisons des adresses Gmail ou Hotmail personnelles pour le travail | نستعمل عناوين جيميل أو هوتمايل شخصية في العمل | IT-M365 +3 |
| b | Notre box Internet est celle du fournisseur, sans autre protection | جهاز الإنترنت هو جهاز المزوّد دون حماية إضافية | IT-FIREWALL +2, IT-NETWORK +1 |
| c | Nos programmes tournent sur un serveur dans nos locaux | برامجنا تعمل على خادم داخل مقرنا | IT-CLOUD-MIG +2, IT-BACKUP +1 |

## 4. Catégorie « Applications, données et systèmes connectés »

### IT-S3 — Situation · présence et outils en ligne

- **FR :** Quel projet numérique vous occupe le plus ?
- **AR :** أي مشروع رقمي يشغلكم أكثر؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Nous n'avons pas de site Internet, ou il est dépassé | ليس لدينا موقع إلكتروني أو موقعنا متجاوز | IT-WEB-SHOWCASE +3 |
| b | Nous voulons vendre en ligne | نريد البيع عبر الإنترنت | IT-ECOMMERCE +3 |
| c | Nous voulons une application mobile pour nos clients | نريد تطبيقاً للهاتف لزبنائنا | IT-MOBILE-APP +3 |
| d | Nous gérons notre activité avec des fichiers Excel qui ne suivent plus | نسيّر نشاطنا بملفات إكسل لم تعد كافية | IT-ERP-CRM +3, IT-WEB-APP +1 |
| e | Nous avons besoin d'un outil fait sur mesure pour notre métier | نحتاج أداة مصممة خصيصاً لمهنتنا | IT-WEB-APP +3 |

### IT-P3 — Approfondissement (si IT-ERP-CRM et IT-WEB-APP sont à égalité)

- **FR :** Ce que vous cherchez existe-t-il déjà sous forme de logiciel du marché ?
- **AR :** هل ما تبحثون عنه موجود كبرنامج جاهز في السوق؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Oui, nous voulons choisir et installer le bon logiciel | نعم، نريد اختيار وتثبيت البرنامج المناسب | IT-ERP-CRM +2 |
| b | Non, notre façon de travailler est particulière | لا، طريقة عملنا خاصة | IT-WEB-APP +2 |

### IT-R3 — Relance « Aucune »

- **FR :** Et parmi ces situations ?
- **AR :** وماذا عن هذه الحالات؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Nous voulons voir nos chiffres clés dans un tableau de bord | نريد رؤية أرقامنا الأساسية في لوحة قيادة | IT-BI +3 |
| b | Nous voulons automatiser des tâches répétitives ou un assistant virtuel | نريد أتمتة مهام متكررة أو مساعداً افتراضياً | IT-AI-AUTO +3 |
| c | Nous voulons des caméras, un contrôle d'accès ou des capteurs | نريد كاميرات أو مراقبة الدخول أو أجهزة استشعار | IT-CCTV-IOT +3 |

### IT-C3 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Nos clients nous demandent souvent notre site ou nos produits en ligne | زبناؤنا يسألون غالباً عن موقعنا أو منتجاتنا على الإنترنت | IT-WEB-SHOWCASE +2, IT-ECOMMERCE +1 |
| b | Nous passons des heures à recopier des données d'un outil à l'autre | نقضي ساعات في نقل البيانات من أداة لأخرى | IT-ERP-CRM +2, IT-AI-AUTO +1 |
| c | Nous avons eu un vol ou une intrusion dans nos locaux | تعرضنا لسرقة أو اقتحام لمقرنا | IT-CCTV-IOT +3 ⚡ |

## 5. Catégorie « Stratégie, gouvernance et architecture »

### IT-S4 — Situation · vision d'ensemble

- **FR :** Avez-vous une vision claire de votre informatique ?
- **AR :** هل لديكم رؤية واضحة لمنظومتكم المعلوماتية؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Oui, nous savons ce que nous avons et où nous allons | نعم، نعرف ما لدينا وإلى أين نتجه | IT-AUDIT-SI −2, IT-ARCHI −2 |
| b | Nous avons accumulé des outils au fil du temps sans plan | راكمنا أدوات مع الوقت دون خطة | IT-ARCHI +3, IT-AUDIT-SI +1 |
| c | Nous dépensons en informatique sans savoir si c'est utile | ننفق على المعلوميات دون معرفة جدواها | IT-AUDIT-SI +3 |
| d | Nos logiciels ne communiquent pas entre eux | برامجنا لا تتواصل في ما بينها | IT-ARCHI +3, IT-ERP-CRM +1 |
| e | Nous préparons une croissance, une fusion ou un nouveau site | نستعد لنمو أو اندماج أو موقع جديد | IT-AUDIT-SI +2, IT-ARCHI +2 |

Visible : masquée pour `SOLO`.

### IT-C4 — Constat « Je ne sais pas »

- **FR :** Laquelle de ces phrases est vraie pour vous ?
- **AR :** أي من هذه العبارات صحيحة بالنسبة لكم؟

| # | FR | AR | Effet |
|---|---|---|---|
| a | Nous n'avons pas de liste de nos logiciels et abonnements | ليست لدينا لائحة ببرامجنا واشتراكاتنا | IT-AUDIT-SI +3 |
| b | Une seule personne connaît tous les accès et mots de passe | شخص واحد فقط يعرف كل المداخل وكلمات المرور | IT-AUDIT-SI +2, IT-BCP-DRP +1 |

IT-S4 n'a pas de relance `R` : ses deux services sont déjà proposés.

## 6. Couverture des 20 services

| Service | Atteint par |
|---|---|
| IT-BACKUP | S1 b c e · C1 a c · C2 c |
| IT-BCP-DRP | S1 e · C1 c · C4 b |
| IT-CYBER-AUDIT | S1 c d · R1 c · C1 b |
| IT-PENTEST | R1 a |
| IT-SOC-MDR | S1 c · R1 b |
| IT-NETWORK | S2 b c · C2 b |
| IT-M365 | S2 d · C2 a |
| IT-VOIP | S2 c e · R2 c |
| IT-CLOUD-MIG | R2 a · C2 c |
| IT-FIREWALL | S1 d · S2 c · R2 b · C1 b · C2 b |
| IT-WEB-SHOWCASE | S3 a · C3 a |
| IT-ECOMMERCE | S3 b · C3 a |
| IT-MOBILE-APP | S3 c |
| IT-ERP-CRM | S3 d · P3 a · S4 d · C3 b |
| IT-WEB-APP | S3 d e · P3 b |
| IT-BI | R3 a |
| IT-AI-AUTO | R3 b · C3 b |
| IT-CCTV-IOT | R3 c · C3 c |
| IT-AUDIT-SI | S4 b c e · C4 a b |
| IT-ARCHI | S4 b d e |


## 7. Causes racines

| Cause | Besoin lié | Condition |
|---|---|---|
| IT-CYBER-AUDIT | IT-PENTEST | les deux détectés, sauf IT-R1 = a |
| IT-BACKUP | IT-BCP-DRP | les deux détectés |
| IT-AUDIT-SI | IT-ARCHI | les deux détectés |
| IT-ARCHI | IT-ERP-CRM | IT-S4 = d |

## 8. Ordre initial

S1, S2, S3, S4. Le moteur réordonne ensuite selon la question qui départage le mieux les services en tête.
