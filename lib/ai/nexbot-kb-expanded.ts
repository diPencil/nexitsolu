/**
 * NexBot expanded knowledge base (2026-12-18 owner request: very
 * large customer-question coverage, zero-token local answers).
 *
 * Three layers:
 * 1. Deep per-service intents generated for all 31 catalog details:
 *    what it includes (real locale overview + features), who needs
 *    it, process, timeline factors, pricing process, and after
 *    delivery support. No invented prices or timeline guarantees:
 *    scope-dependent answers explain the process and route to a
 *    quotation request.
 * 2. Per-category process, timeline, pricing and audience intents.
 * 3. Hand written customer FAQ intents (pricing, payment, account,
 *    store, subscriptions, objections, terms explained, dialect
 *    phrasing) with verified site facts only.
 */

import type { NexbotIntent, NexbotLink, NexbotSuggestion } from "./nexbot-kb"

const CHIPS: Record<"en" | "ar", Record<string, NexbotSuggestion>> = {
    en: {
        services: { label: "Our services", message: "What services do you offer?" },
        order: { label: "Order a service", message: "How do I order a service?" },
        price: { label: "Get a price", message: "How do I get a price quotation?" },
        contact: { label: "Contact us", message: "How can I contact you?" },
        consultation: { label: "Free consultation", message: "How do I book a free consultation?" },
        support: { label: "Technical support", message: "How do I get technical support?" },
    },
    ar: {
        services: { label: "خدماتنا", message: "ايه الخدمات اللي بتقدموها؟" },
        order: { label: "طلب خدمة", message: "ازاي اطلب خدمة؟" },
        price: { label: "معرفة السعر", message: "ازاي اعرف سعر خدمة؟" },
        contact: { label: "تواصل معنا", message: "ازاي اتواصل معاكم؟" },
        consultation: { label: "استشارة مجانية", message: "ازاي احجز استشارة مجانية؟" },
        support: { label: "الدعم الفني", message: "ازاي احصل على دعم فني؟" },
    },
}

function sug(keys: string[]): NexbotIntent["suggestions"] {
    return {
        en: keys.map((k) => CHIPS.en[k]),
        ar: keys.map((k) => CHIPS.ar[k]),
    }
}

interface ServiceInfo {
    slug: string
    cat: string
    nameEn: string
    nameAr: string
    overviewEn: string
    overviewAr: string
    featuresEn: string[]
    featuresAr: string[]
}

const SERVICE_INFO: ServiceInfo[] = [
    {
        "slug": "digital/graphic-design",
        "cat": "digital",
        "nameEn": "Graphic Design & Visual Identity",
        "nameAr": "تصميم الجرافيك والهوية البصرية",
        "overviewEn": "Visual identity is the heart of your brand. Our creative team designs everything from logos and brand guidelines to marketing materials and social media assets, ensuring a consistent, high-impact presence that resonates with your customers.",
        "overviewAr": "الهوية البصرية هي قلب علامتك التجارية. يقوم فريقنا الإبداعي بتصميم كل شيء من الشعارات وإرشادات العلامة التجارية إلى المواد التسويقية وأصول وسائل التواصل الاجتماعي، مما يضمن حضوراً متسقاً وعالي التأثير يلقى صدى لدى عملائك.",
        "featuresEn": [
            "Logo & Brand Identity",
            "Print & Marketing Materials",
            "Custom Illustrations",
            "Brand Guidelines"
        ],
        "featuresAr": [
            "تصميم الشعار والهوية",
            "المواد المطبوعة والتسويقية",
            "رسوم توضيحية مخصصة",
            "إرشادات العلامة التجارية"
        ]
    },
    {
        "slug": "digital/social-media",
        "cat": "digital",
        "nameEn": "Social Media Management",
        "nameAr": "إدارة وسائل التواصل الاجتماعي",
        "overviewEn": "Social media is where your brand lives and breathes. We manage your entire social presence, from content creation and scheduling to community management and performance tracking, turning followers into fans.",
        "overviewAr": "وسائل التواصل الاجتماعي هي المكان الذي تعيش فيه علامتك التجارية. نحن ندير تواجدك الاجتماعي بالكامل، من إنشاء المحتوى والجدولة إلى إدارة المجتمع وتتبع الأداء، وتحويل المتابعين إلى معجبين.",
        "featuresEn": [
            "Creative Content",
            "Community Engagement",
            "Social Strategy",
            "Performance Tracking"
        ],
        "featuresAr": [
            "المحتوى الإبداعي",
            "إشراك المجتمع",
            "الاستراتيجية الاجتماعية",
            "تتبع الأداء"
        ]
    },
    {
        "slug": "digital/ux-ui",
        "cat": "digital",
        "nameEn": "UX-UI Design Pilot",
        "nameAr": "تصميم تجربة وواجهة المستخدم (UX-UI Pilot)",
        "overviewEn": "The best digital products are invisible, they just work. Our UX/UI experts focus on creating seamless, frictionless experiences that guide users toward their goals while delighting them with beautiful, modern interfaces.",
        "overviewAr": "أفضل المنتجات الرقمية هي تلك التي لا تشعر بوجود تعقيد فيها. يركز خبراء UX/UI لدينا على إنشاء تجارب سلسة وخالية من الاحتكاك توجه المستخدمين نحو أهدافهم مع الاستمتاع بواجهات جميلة وعصرية.",
        "featuresEn": [
            "Modern UI Design",
            "Seamless UX Flows",
            "High-Fidelity Prototyping",
            "User-Centric Research"
        ],
        "featuresAr": [
            "تصميم واجهة مستخدم عصري",
            "تدفقات UX سلسة",
            "نماذج أولية عالية الدقة",
            "بحث يركز على المستخدم"
        ]
    },
    {
        "slug": "digital/design",
        "cat": "digital",
        "nameEn": "UI/UX Design",
        "nameAr": "تصميم واجهات وتجربة المستخدم",
        "overviewEn": "Good design is more than appearance. We research how your users work, then design interfaces that make every task simple, consistent, and enjoyable across web and mobile.",
        "overviewAr": "التصميم الجيد أكثر من مجرد مظهر. ندرس كيف يعمل مستخدموك، ثم نصمم واجهات تجعل كل مهمة بسيطة ومتسقة وممتعة على الويب والجوال.",
        "featuresEn": [
            "UI Design",
            "UX Research",
            "Brand Identity",
            "Prototyping"
        ],
        "featuresAr": [
            "تصميم الواجهات",
            "أبحاث تجربة المستخدم",
            "الهوية البصرية",
            "النماذج الأولية"
        ]
    },
    {
        "slug": "digital/video",
        "cat": "digital",
        "nameEn": "Professional Video Production",
        "nameAr": "إنتاج الفيديو الاحترافي",
        "overviewEn": "In a world of short attention spans, video is king. We provide high-quality video production services, from concept development and scriptwriting to filming and post-production, ensuring your message is delivered with impact.",
        "overviewAr": "في عالم يتسم بقصر فترات الانتباه، الفيديو هو الملك. نحن نقدم خدمات إنتاج فيديو عالية الجودة، من تطوير المفهوم وكتابة السيناريو إلى التصوير وما بعد الإنتاج، مما يضمن وصول رسالتك بتأثير قوي.",
        "featuresEn": [
            "Commercial Production",
            "Corporate Documentaries",
            "Professional Post-Production",
            "Concept & Scripting"
        ],
        "featuresAr": [
            "إنتاج الإعلانات التجارية",
            "الأفلام الوثائقية للمؤسسات",
            "مونتاج احترافي (Post-Production)",
            "المفهوم والسيناريو"
        ]
    },
    {
        "slug": "digital/motion",
        "cat": "digital",
        "nameEn": "3D Motion Graphics & Animation",
        "nameAr": "الموشن جرافيك والتحريك ثلاثي الأبعاد",
        "overviewEn": "Motion graphics transform static information into engaging experiences. We specialize in high-end 2D and 3D animations that explain complex concepts, enhance brand identity, and create a lasting impression on your audience.",
        "overviewAr": "يحول الموشن جرافيك المعلومات الثابتة إلى تجارب تفاعلية جذابة. نحن متخصصون في الرسوم المتحركة عالية الجودة ثنائية وثلاثية الأبعاد التي تشرح المفاهيم المعقدة، وتعزز هوية العلامة التجارية، وتترك انطباعاً دائماً لدى جمهورك.",
        "featuresEn": [
            "3D Modeling & Animation",
            "Explainer Videos",
            "Logo & Brand Animation",
            "UI Motion Design"
        ],
        "featuresAr": [
            "النمذجة والتحريك ثلاثي الأبعاد",
            "فيديوهات الشرح (Explainer)",
            "تحريك الشعار والعلامة التجارية",
            "تصميم حركة الواجهات (UI Motion)"
        ]
    },
    {
        "slug": "digital/marketing",
        "cat": "digital",
        "nameEn": "Digital Marketing Strategy",
        "nameAr": "استراتيجية التسويق الرقمي",
        "overviewEn": "Marketing in the digital age requires more than just ads. We design comprehensive digital strategies that combine SEO, social media management, and content marketing to build brand authority and convert leads into loyal customers.",
        "overviewAr": "يتطلب التسويق في العصر الرقمي أكثر من مجرد إعلانات. نحن نصمم استراتيجيات رقمية شاملة تجمع بين الكلمات المفتاحية (SEO)، وإدارة وسائل التواصل الاجتماعي، وتسويق المحتوى لبناء سلطة العلامة التجارية وتحويل العملاء المحتملين إلى عملاء مخلصين.",
        "featuresEn": [
            "Search Engine Optimization (SEO)",
            "Social Media Management",
            "Content Strategy",
            "Performance Analytics"
        ],
        "featuresAr": [
            "تحسين محركات البحث (SEO)",
            "إدارة وسائل التواصل الاجتماعي",
            "استراتيجية المحتوى",
            "تحليلات الأداء"
        ]
    },
    {
        "slug": "hardware/servers",
        "cat": "hardware",
        "nameEn": "Server & Workstation Preparation",
        "nameAr": "تجهيز السيرفرات والمحطات",
        "overviewEn": "A high-performance business starts with a robust server environment. We provide complete setup, configuration, and optimization services for physical and virtual servers, ensuring your team has the processing power they need to excel.",
        "overviewAr": "يبدأ العمل عالي الأداء ببيئة خوادم قوية. نحن نقدم خدمات الإعداد والتكوين والتحسين الكاملة للخوادم المادية والافتراضية، مما يضمن حصول فريقك على قوة المعالجة التي يحتاجونها للتفوق.",
        "featuresEn": [
            "High-Performance Computing",
            "Custom Server Architecture",
            "Server Virtualization",
            "Advanced Storage Solutions"
        ],
        "featuresAr": [
            "حوسبة عالية الأداء",
            "بنية خوادم مخصصة",
            "افتراضية الخوادم (Virtualization)",
            "حلول التخزين المتقدمة"
        ]
    },
    {
        "slug": "hardware/networks",
        "cat": "hardware",
        "nameEn": "Network & Cabling Equipment",
        "nameAr": "تجهيزات الشبكات والكابلات",
        "overviewEn": "A business is only as fast as its network. We design and install high-performance network infrastructures, from structured cabling to enterprise-grade wireless solutions, ensuring seamless connectivity for all your devices.",
        "overviewAr": "لا تزيد سرعة العمل عن سرعة شبكته. نحن نصمم ونركب بنيات تحتية للشبكات عالية الأداء، من الكابلات المهيكلة إلى الحلول اللاسلكية المخصصة للمؤسسات، مما يضمن اتصالاً سلساً لجميع أجهزتك.",
        "featuresEn": [
            "Structured Cabling",
            "Enterprise WiFi Solutions",
            "Switching & Routing",
            "Secure Remote Access"
        ],
        "featuresAr": [
            "الكابلات المهيكلة",
            "حلول الواي فاي للمؤسسات",
            "التبديل والتوجيه (Switching & Routing)",
            "وصول آمن عن بعد"
        ]
    },
    {
        "slug": "hardware/maintenance",
        "cat": "hardware",
        "nameEn": "Maintenance & Tech Support Contracts",
        "nameAr": "عقود الصيانة والدعم الفني",
        "overviewEn": "Don't wait for things to break. Our maintenance contracts are designed to keep your hardware running at peak performance through regular check-ups, proactive updates, and priority support when you need it most.",
        "overviewAr": "لا تنتظر حتى تتعطل الأشياء. تم تصميم عقود الصيانة لدينا للحفاظ على تشغيل أجهزتك في ذروة الأداء من خلال الفحوصات المنتظمة والتحديثات الاستباقية والدعم ذي الأولوية عندما تكون في أمس الحاجة إليه.",
        "featuresEn": [
            "Preventive Maintenance",
            "OS & Software Management",
            "Emergency Response",
            "Guaranteed SLAs"
        ],
        "featuresAr": [
            "الصيانة الوقائية",
            "إدارة النظام والبرمجيات",
            "استجابة الطوارئ",
            "اتفاقيات مستوى الخدمة (SLAs)"
        ]
    },
    {
        "slug": "hardware/cctv",
        "cat": "hardware",
        "nameEn": "CCTV & Security Systems",
        "nameAr": "كاميرات المراقبة وأنظمة الأمن",
        "overviewEn": "Security is not just about cameras; it's about peace of mind. We provide end-to-end security solutions, from high-definition IP cameras to advanced access control systems, all integrated into a single, easy-to-manage platform.",
        "overviewAr": "الأمن لا يتعلق فقط بالكاميرات، بل يتعلق براحة البال. نحن نقدم حلولاً أمنية متكاملة، من كاميرات IP عالية الدقة إلى أنظمة التحكم في الوصول المتقدمة، وجميعها مدمجة في منصة واحدة سهلة الإدارة.",
        "featuresEn": [
            "HD IP Surveillance",
            "NVR & Storage Setup",
            "Access Control Systems",
            "Smart AI Analytics"
        ],
        "featuresAr": [
            "مراقبة IP عالية الدقة",
            "إعداد NVR والتخزين",
            "أنظمة التحكم في الوصول",
            "تحليلات الذكاء الاصطناعي الذكية"
        ]
    },
    {
        "slug": "hardware/field_support",
        "cat": "hardware",
        "nameEn": "Field Technical Support",
        "nameAr": "الدعم الفني الميداني (Field Tech)",
        "overviewEn": "Some problems can't be solved remotely. Our field support teams are ready to deploy to your location to handle hardware repairs, equipment installation, and complex troubleshooting on the spot, minimizing your downtime.",
        "overviewAr": "لا يمكن حل بعض المشكلات عن بعد. فرق الدعم الميداني لدينا جاهزة للاتنقال إلى موقعك للتعامل مع إصلاحات الأجهزة بجميع أنواعها، وتركيب المعدات، وحل المشكلات المعقدة على الفور، مما يقلل من وقت التوقف عن العمل.",
        "featuresEn": [
            "On-Site Hardware Repair",
            "Equipment Installation",
            "Regular Site Audits",
            "Rapid Field Response"
        ],
        "featuresAr": [
            "إصلاح الأجهزة في الموقع",
            "تركيب المعدات",
            "عمليات تدقيق دورية للموقع",
            "استجابة ميدانية سريعة"
        ]
    },
    {
        "slug": "hardware/workstations",
        "cat": "hardware",
        "nameEn": "Workstations & Laptops",
        "nameAr": "أجهزة الحواسيب واللابتوبات",
        "overviewEn": "We don't just sell computers; we provide productivity tools. Our selection of business-grade laptops and workstations are chosen for their reliability, performance, and long-term durability, backed by our expert configuration and support.",
        "overviewAr": "نحن لا نبيع أجهزة الكمبيوتر فحسب؛ بل نوفر أدوات الإنتاجية. تم اختيار مجموعتنا من أجهزة اللابتوب ومحطات العمل المخصصة للأعمال لموثوقيتها وأدائها ومتانتها على المدى الطويل، مدعومة بتكويننا وخبرتنا في الدعم.",
        "featuresEn": [
            "Business-Grade Laptops",
            "Professional Workstations",
            "Custom Configuration",
            "Hardware Lifecycle Management"
        ],
        "featuresAr": [
            "لابتوبات فئة الأعمال",
            "محطات عمل احترافية",
            "تكوين مخصص",
            "إدارة دورة حياة الأجهزة"
        ]
    },
    {
        "slug": "hosting-vps/buying",
        "cat": "hosting-vps",
        "nameEn": "Domain & Hosting Purchase",
        "nameAr": "شراء الدومين والاستضافة",
        "overviewEn": "Choosing the right domain and hosting is critical for your website's speed, security, and SEO. We help you select and procure the perfect domain name and provide high-performance hosting solutions that ensure your site is always fast, secure, and accessible.",
        "overviewAr": "يعد اختيار الدومين والاستضافة المناسبين أمراً بالغ الأهمية لسرعة موقعك وأمانه وتحسين محركات البحث. نحن نساعدك في اختيار وحجز اسم الدومين المثالي ونوفر حلول استضافة عالية الأداء تضمن أن يكون موقعك دائماً سريعاً وآمناً وسهل الوصول إليه.",
        "featuresEn": [
            "Domain Registration",
            "High-Performance Hosting",
            "SSL Certificates",
            "Expert Configuration"
        ],
        "featuresAr": [
            "تسجيل الدومين",
            "استضافة عالية الأداء",
            "شهادات SSL",
            "إعداد الخبراء"
        ]
    },
    {
        "slug": "hosting-vps/vps",
        "cat": "hosting-vps",
        "nameEn": "Virtual Private Servers (VPS)",
        "nameAr": "خوادم الـ VPS الخاصة",
        "overviewEn": "Nexit's VPS services provide a completely isolated server environment with dedicated resources (CPU, RAM, Storage) that you don't share with anyone. This ensures complete stability for your site or app, with root access to configure the server to suit your unique technical needs.",
        "overviewAr": "توفر لك خدمات الـ VPS من نيكسيت بيئة خوادم معزولة تماماً مع موارد مخصصة (CPU, RAM, Storage) لا تتشاركها مع أحد. هذا يضمن استقراراً كاملاً لموقعك أو تطبيقك، مع إمكانية الوصول للجذر (Root Access) لتهيئة الخادم بما يناسب احتياجاتك التقنية الفريدة.",
        "featuresEn": [
            "Full Root Access",
            "Dedicated Resources",
            "Enhanced Security",
            "Easy Scaling"
        ],
        "featuresAr": [
            "وصول كامل للجذر",
            "موارد مخصصة",
            "أمان معزز",
            "توسعة سهلة"
        ]
    },
    {
        "slug": "hosting-vps/cloud",
        "cat": "hosting-vps",
        "nameEn": "Cloud Hosting Solutions",
        "nameAr": "حلول الاستضافة السحابية",
        "overviewEn": "Cloud hosting relies on distributing your data across a network of interconnected servers, ensuring your site stays available even if a physical server fails. It's the perfect solution for sites that experience traffic fluctuations and need smart, automatic load balancing.",
        "overviewAr": "تعتمد الاستضافة السحابية على توزيع بياناتك عبر شبكة من الخوادم المترابطة، مما يضمن أن موقعك سيظل متاحاً حتى في حالة تعطل أحد الخوادم الفيزيائية. إنها الحل الأمثل للمواقع التي تشهد تقلبات في عدد الزوار وتحتاج إلى موازنة حمل (Load Balancing) ذكية وتلقائية.",
        "featuresEn": [
            "Ultra-High Availability",
            "Automatic Scaling",
            "Pay As You Grow",
            "Full Management"
        ],
        "featuresAr": [
            "توفر عالي جداً",
            "توسعة تلقائية",
            "ادفع حسب استهلاكك",
            "إدارة كاملة"
        ]
    },
    {
        "slug": "hosting-vps/email",
        "cat": "hosting-vps",
        "nameEn": "Business Official Emails",
        "nameAr": "إيميلات الشركات الرسمية",
        "overviewEn": "A professional email address (you@yourbrand.com) is essential for building trust with your clients. Our business email solutions provide robust security, seamless integration with your favorite devices, and large storage capacities, all backed by our specialist support.",
        "overviewAr": "يعد عنوان البريد الإلكتروني الاحترافي (you@yourbrand.com) أمراً ضرورياً لبناء الثقة مع عملائك. توفر حلول البريد الإلكتروني للأعمال لدينا أماناً قوياً، ودمجاً سلساً مع أجهزتك المفضلة، وسعات تخزين كبيرة، وكل ذلك مدعوم بدعمنا المتخصص.",
        "featuresEn": [
            "Custom Domain Email",
            "Advanced Anti-Spam",
            "Seamless Sync",
            "Enterprise Security"
        ],
        "featuresAr": [
            "بريد إلكتروني بدومين مخصص",
            "حماية متقدمة من السبام",
            "مزامنة سلسة",
            "أمن الشركات والمؤسسات"
        ]
    },
    {
        "slug": "hosting-vps/migration",
        "cat": "hosting-vps",
        "nameEn": "Website & Email Migration",
        "nameAr": "نقل المواقع والإيميلات",
        "overviewEn": "Moving your website to a new host can be daunting. Our expert migration team handles the entire process for you, from transferring files and databases to reconfiguring DNS, ensuring your site moves smoothly with zero downtime and no data loss.",
        "overviewAr": "قد يكون نقل موقعك الإلكتروني إلى مستضيف جديد أمراً مرهقاً. يتولى فريق الترحيل الخبير لدينا العملية بالكامل نيابة عنك - من نقل الملفات وقواعد البيانات إلى إعادة تكوين DNS - مما يضمن انتقال موقعك بسلاسة مع عدم وجود وقت توقف وعدم فقدان للبيانات.",
        "featuresEn": [
            "Full Website Transfer",
            "DNS & Email Migration",
            "Zero-Downtime Guarantee",
            "Post-Migration Testing"
        ],
        "featuresAr": [
            "نقل كامل للموقع",
            "ترحيل الـ DNS والبريد",
            "ضمان عدم التوقف",
            "اختبار ما بعد الترحيل"
        ]
    },
    {
        "slug": "hosting-vps/dedicated",
        "cat": "hosting-vps",
        "nameEn": "Dedicated Server Hosting",
        "nameAr": "الخوادم الكاملة المخصصة",
        "overviewEn": "Dedicated Servers are the pinnacle of hosting, where your organization gets a full physical server with all its resources. This level is for major companies, banking apps, and platforms that demand the highest standards of security, speed, and hardware control.",
        "overviewAr": "الخوادم المخصصة (Dedicated Servers) هي قمة هرم الاستضافة، حيث تحصل مؤسستك على جهاز خادم فيزيائي كامل بكافة موارده. هذا المستوى مخصص للشركات الكبرى، تطبيقات البنوك، والمنصات التي تطلب أعلى معايير الأمان والسرعة والتحكم في الهاردوير نفسه.",
        "featuresEn": [
            "Maximum Possible Performance",
            "Hardware Control",
            "Unmatched Security",
            "Priority Technical Support"
        ],
        "featuresAr": [
            "أقصى أداء ممكن",
            "تحكم في العتاد",
            "أمان لا يضاهى",
            "دعم فني ذو أولوية"
        ]
    },
    {
        "slug": "it-accelerators/automation",
        "cat": "it-accelerators",
        "nameEn": "Process Automation and AI",
        "nameAr": "أتمتة العمليات والذكاء الاصطناعي",
        "overviewEn": "Our process automation solutions go beyond simple task replacement. We implement intelligent systems that learn and adapt, allowing your business to scale rapidly while maintaining peak efficiency and reducing human error.",
        "overviewAr": "تتجاوز حلول أتمتة العمليات لدينا مجرد استبدال المهام البسيطة. نحن ننفذ أنظمة ذكية تتعلم وتتكيف، مما يسمح لعملك بالتوسع بسرعة مع الحفاظ على ذروة الكفاءة وتقليل الأخطاء البشرية.",
        "featuresEn": [
            "AI-Driven Workflows",
            "Operational Efficiency",
            "Scalable Growth",
            "Continuous Innovation"
        ],
        "featuresAr": [
            "سير عمل مدعوم بالذكاء الاصطناعي",
            "الكفاءة التشغيلية",
            "نمو قابل للتوسع",
            "ابتكار مستمر"
        ]
    },
    {
        "slug": "it-accelerators/analytics",
        "cat": "it-accelerators",
        "nameEn": "Data Analytics and Insights",
        "nameAr": "تحليلات البيانات والرؤى",
        "overviewEn": "In the digital age, data is your most valuable asset. Our analytics solutions help you collect, process, and visualize complex data sets, giving you a clear understanding of your performance and market trends.",
        "overviewAr": "في العصر الرقمي، البيانات هي أصلك الأكثر قيمة. تساعدك حلول التحليلات الخاصة بنا على جمع ومعالجة وتصور مجموعات البيانات المعقدة، مما يمنحك فهماً واضحاً لأدائك واتجاهات السوق.",
        "featuresEn": [
            "Advanced Data Collection",
            "Interactive Dashboards",
            "Predictive Modeling",
            "Custom Insight Reports"
        ],
        "featuresAr": [
            "جمع البيانات المتقدم",
            "لوحات معلومات تفاعلية",
            "النمذجة التنبؤية",
            "تقارير رؤى مخصصة"
        ]
    },
    {
        "slug": "it-accelerators/business_intelligence",
        "cat": "it-accelerators",
        "nameEn": "Business Intelligence (BI)",
        "nameAr": "ذكاء الأعمال (BI)",
        "overviewEn": "Our BI solutions provide more than just numbers. We deliver a comprehensive view of your market positioning, operational bottlenecks, and growth opportunities through advanced data modeling and strategic analysis.",
        "overviewAr": "توفر حلول BI الخاصة بنا أكثر من مجرد أرقام. نحن نقدم رؤية شاملة لمكانتك في السوق، والاختناقات التشغيلية، وفرص النمو من خلال نمذجة البيانات المتقدمة والتحليل الاستراتيجي.",
        "featuresEn": [
            "Market Intelligence",
            "Operational Performance BI",
            "Customer Behavior Analysis",
            "Executive Level Reporting"
        ],
        "featuresAr": [
            "ذكاء السوق",
            "ذكاء الأداء التشغيلي",
            "تحليل سلوك العملاء",
            "تقارير المستوى التنفيذي"
        ]
    },
    {
        "slug": "it-accelerators/consulting",
        "cat": "it-accelerators",
        "nameEn": "IT Consulting Services",
        "nameAr": "الاستشارات التقنية (IT Consulting)",
        "overviewEn": "We don't just recommend tools; we design strategies. Our consulting services help you align your IT infrastructure with your business goals, ensuring every investment drives measurable value and long-term success.",
        "overviewAr": "نحن لا نوصي بالأدوات فحسب، بل نصمم الاستراتيجيات. تساعدك خدماتنا الاستشارية على مواءمة بنيتك التحتية للـ IT مع أهداف عملك، مما يضمن أن كل استثمار يدفع قيمة ملموسة ونجاحاً طويل الأمد.",
        "featuresEn": [
            "Digital Strategy Roadmap",
            "IT Infrastructure Audit",
            "Compliance & Security",
            "Business Transformation"
        ],
        "featuresAr": [
            "خارطة طريق الاستراتيجية الرقمية",
            "تدقيق البنية التحتية للـ IT",
            "الامتثال والأمن",
            "تحول الأعمال"
        ]
    },
    {
        "slug": "it-accelerators/managed_it",
        "cat": "it-accelerators",
        "nameEn": "Managed IT Operations",
        "nameAr": "الخدمات التقنية المُدارة (Managed IT)",
        "overviewEn": "Managing IT internally can be costly and distracting. Our managed services provide you with a dedicated team of experts who monitor, maintain, and support your systems 24/7, ensuring maximum uptime and security.",
        "overviewAr": "يمكن أن تكون إدارة تكنولوجيا المعلومات داخلياً مكلفة ومشتتة للانتباه. توفر لك خدماتنا المدارة فريقاً متخصصاً من الخبراء الذين يراقبون ويصونون ويدعمون أنظمتك على مدار الساعة طوال أيام الأسبوع، مما يضمن أقصى قدر من الجهوزية والأمان.",
        "featuresEn": [
            "24/7 System Monitoring",
            "Help Desk & Technical Support",
            "Backup & Disaster Recovery",
            "Patch Management"
        ],
        "featuresAr": [
            "مراقبة الأنظمة 24/7",
            "مكتب المساعدة والدعم الفني",
            "النسخ الاحتياطي والتعافي من الكوارث",
            "إدارة التحديثات"
        ]
    },
    {
        "slug": "it-accelerators/cloud_transformation",
        "cat": "it-accelerators",
        "nameEn": "Cloud Transformation",
        "nameAr": "التحول السحابي الشامل",
        "overviewEn": "Transitioning to the cloud is more than just a migration; it's a transformation. We help you design and implement cloud architectures that reduce costs, improve accessibility, and provide the ultimate platform for innovation.",
        "overviewAr": "الانتقال إلى السحابة هو أكثر من مجرد هجرة؛ إنه تحول. نحن نساعدك على تصميم وتنفيذ هياكل سحابية تقلل التكاليف وتحسن إمكانية الوصول وتوفر المنصة المثالية للابتكار.",
        "featuresEn": [
            "Cloud Migration",
            "Hybrid Cloud Solutions",
            "SaaS Implementation",
            "Cost Optimization"
        ],
        "featuresAr": [
            "الهجرة السحابية",
            "حلول السحابة الهجينة",
            "تنفيذ الـ SaaS",
            "تحسين التكلفة"
        ]
    },
    {
        "slug": "software/erp",
        "cat": "software",
        "nameEn": "Enterprise Resource Planning (ERP Systems)",
        "nameAr": "أنظمة إدارة الموارد المؤسسية (ERP Systems)",
        "overviewEn": "In today's complex business landscape, disconnected systems lead to data silos and inefficiency. Our custom ERP solutions integrate every aspect of your organization, from finance and HR to supply chain and sales, into a single, cohesive platform.",
        "overviewAr": "في مشهد الأعمال المعقد اليوم، تؤدي الأنظمة المنفصلة إلى صوامع البيانات وعدم الكفاءة. تعمل حلول ERP المخصصة لدينا على دمج كل جانب من جوانب مؤسستك - من المالية والموارد البشرية إلى سلسلة التوريد والمبيعات - في منصة واحدة متماسكة.",
        "featuresEn": [
            "Financial Management",
            "Human Resources",
            "Supply Chain & Inventory",
            "Real-time Analytics"
        ],
        "featuresAr": [
            "الإدارة المالية",
            "الموارد البشرية",
            "سلسلة التوريد والمخزون",
            "تحليلات الوقت الفعلي"
        ]
    },
    {
        "slug": "software/crm",
        "cat": "software",
        "nameEn": "Customer Relationship Management (CRM) & Loyalty",
        "nameAr": "إدارة علاقات العملاء (CRM) والولاء",
        "overviewEn": "Our CRM solutions are designed to help you understand your customers better. By centralizing communication, tracking interactions, and automating follow-ups, we help you turn leads into lifelong partners.",
        "overviewAr": "تم تصميم حلول CRM الخاصة بنا لمساعدتك على فهم عملائك بشكل أفضل. من خلال مواءمة الاتصالات وتتبع التفاعلات وأتمتة المتابعات، نساعدك على تحويل العملاء المحتملين إلى شركاء مدى الحياة.",
        "featuresEn": [
            "Unified Contact Management",
            "Sales Pipeline Tracking",
            "Marketing Automation",
            "Customer Support Suite"
        ],
        "featuresAr": [
            "إدارة جهات اتصال موحدة",
            "تتبع مبيعاتك",
            "أتمتة التسويق",
            "جناح دعم العملاء"
        ]
    },
    {
        "slug": "software/automation",
        "cat": "software",
        "nameEn": "Business Process Automation (BPA)",
        "nameAr": "أتمتة العمليات الإدارية (Business Process Automation)",
        "overviewEn": "Manual processes slow down your business and increase the risk of error. Our BPA solutions use modern technologies to automate workflows, ensuring your team can focus on high-value strategic initiatives instead of administrative overhead.",
        "overviewAr": "تؤدي العمليات اليدوية إلى إبطاء عملك وزيادة خطر الخطأ. تستخدم حلول BPA الخاصة بنا تقنيات حديثة لأتمتة سير العمل، مما يضمن أن فريقك يمكنه التركيز على المبادرات الاستراتيجية عالية القيمة بدلاً من الأعباء الإدارية.",
        "featuresEn": [
            "Intelligent Workflow Design",
            "Seamless System Integration",
            "Robotic Process Automation (RPA)",
            "Automated Reporting"
        ],
        "featuresAr": [
            "تصميم سير العمل الذكي",
            "تكامل سلس للأنظمة",
            "أتمتة العمليات الروبوتية (RPA)",
            "تقارير آلية"
        ]
    },
    {
        "slug": "software/custom",
        "cat": "software",
        "nameEn": "Custom Application & Platform Development",
        "nameAr": "تطوير التطبيقات والمنصات المخصصة",
        "overviewEn": "Off-the-shelf software often comes with features you don't need or lacks those you do. We build custom applications from the ground up, ensuring a perfect fit for your workflow, brand, and scalability goals.",
        "overviewAr": "غالباً ما تأتي البرامج الجاهزة بميزات لا تحتاج إليها أو تفتقر إلى تلك التي تحتاجها. نحن نبني تطبيقات مخصصة من الألف إلى الياء، مما يضمن ملاءمة مثالية لسير عملك وعلامتك التجارية وأهداف التوسع الخاصة بك.",
        "featuresEn": [
            "Web Application Development",
            "Mobile App Development",
            "Scalable Backend Systems",
            "Custom API Development"
        ],
        "featuresAr": [
            "تطوير تطبيقات الويب",
            "تطوير تطبيقات الجوال",
            "أنظمة خلفية قابلة للتوسع",
            "تطوير واجهة برمجة التطبيقات (API) المخصصة"
        ]
    },
    {
        "slug": "software/hrm",
        "cat": "software",
        "nameEn": "Human Resource Management (HRM)",
        "nameAr": "إدارة الموارد البشرية (HRM)",
        "overviewEn": "Our HRM system centralizes all employee-related operations into one intelligent platform. From hiring and onboarding to payroll, performance reviews, and compliance, we streamline every stage of the employee lifecycle, giving HR teams the tools to focus on people, not paperwork.",
        "overviewAr": "يقوم نظام HRM الخاص بنا بتركيز جميع العمليات المتعلقة بالمواظفين في منصة واحدة ذكية. من التوظيف وإعداد الموظفين الجدد إلى الرواتب، تقييم الأداء، والامتثال، نحن نبسط كل مرحلة من دورة حياة الموظف، مما يمنح فرق الموارد البشرية الأدوات اللازمة للتركيز على الأشخاص، وليس الأوراق.",
        "featuresEn": [
            "Recruitment & Onboarding",
            "Payroll & Benefits",
            "Performance Management",
            "Attendance & Leave"
        ],
        "featuresAr": [
            "التوظيف وإعداد الموظفين",
            "الرواتب والمزايا",
            "إدارة الأداء",
            "الحضور والإجازات"
        ]
    },
    {
        "slug": "software/bms",
        "cat": "software",
        "nameEn": "Business Management System (BMS)",
        "nameAr": "نظام إدارة الأعمال (BMS)",
        "overviewEn": "The NexIT BMS is designed to give business owners and managers a complete, real-time overview of all operations. By consolidating financials, projects, teams, and client management into a single dashboard, it eliminates the need for fragmented tools and transforms complexity into clarity.",
        "overviewAr": "تم تصميم نظام NexIT BMS لمنح مديري وأصحاب الأعمال رؤية شاملة ولحظية على جميع العمليات. من خلال دمج الجوانب المالية والمشاريع والفرق وإدارة العملاء في لوحة تحكم واحدة، فإنه يقضي على الحاجة لتجزئة الأدوات ويحول التعقيد إلى وضوح.",
        "featuresEn": [
            "Unified Dashboard",
            "Project & Task Management",
            "Financial Oversight",
            "Team Collaboration"
        ],
        "featuresAr": [
            "لوحة تحكم موحدة",
            "إدارة المشاريع والمهام",
            "الرقابة المالية",
            "تعاون الفريق"
        ]
    }
]

const CATEGORIES: { slug: string; href: string; nameEn: string; nameAr: string }[] = [
    {
        "slug": "digital",
        "href": "/services/digital",
        "nameEn": "Digital Services",
        "nameAr": "الخدمات الرقمية"
    },
    {
        "slug": "hardware",
        "href": "/services/hardware",
        "nameEn": "Hardware Solutions",
        "nameAr": "حلول الأجهزة"
    },
    {
        "slug": "hosting-vps",
        "href": "/services/hosting-vps",
        "nameEn": "Hosting and VPS",
        "nameAr": "الاستضافة والخوادم الافتراضية"
    },
    {
        "slug": "it-accelerators",
        "href": "/services/it-accelerators",
        "nameEn": "IT Accelerators",
        "nameAr": "مسرعات تكنولوجيا المعلومات"
    },
    {
        "slug": "software",
        "href": "/services/software",
        "nameEn": "Software Development",
        "nameAr": "تطوير البرمجيات"
    },
    {
        "slug": "managed-it",
        "href": "/services/managed-it",
        "nameEn": "Managed IT",
        "nameAr": "إدارة تكنولوجيا المعلومات"
    }
]

function orderHref(slug: string): string {
    return `/quotation/request?service=${slug}`
}

function serviceLinks(s: ServiceInfo): NexbotLink[] {
    return [
        { labelEn: s.nameEn, labelAr: s.nameAr, href: `/services/${s.slug}` },
        { labelEn: "Order this service", labelAr: "اطلب هذه الخدمة", href: orderHref(s.slug) },
    ]
}

const PROCESS_EN =
    "Our approach has four steps: Discovery (understanding your goals), Strategy (roadmap and the right approach), Execution (delivery with testing), and Deployment (rollout with managed support and monitoring)."
const PROCESS_AR =
    "طريقتنا أربع خطوات: الاكتشاف (فهم أهدافك)، الاستراتيجية (خارطة الطريق والنهج المناسب)، التنفيذ (التسليم مع الاختبار)، والنشر (الإطلاق مع الدعم والإدارة والمتابعة)."

function deepIntents(s: ServiceInfo): NexbotIntent[] {
    const id = s.slug.replace(/\//g, "-")
    const links = serviceLinks(s)
    const suggestions = sug(["order", "price", "consultation", "contact"])
    return [
        {
            id: `deep-${id}-includes`,
            keywords: {
                en: [
                    `what does ${s.nameEn} include`,
                    `${s.nameEn} deliverables`,
                    `${s.nameEn} features`,
                    `what do i get with ${s.nameEn}`,
                ],
                ar: [
                    `${s.nameAr} بيشمل ايه`,
                    `مميزات ${s.nameAr}`,
                    `هستلم ايه في ${s.nameAr}`,
                    `تفاصيل ${s.nameAr}`,
                ],
            },
            answer: {
                en: `${s.overviewEn}\nIt typically covers: ${s.featuresEn.join(", ")}. The exact deliverables are confirmed in your quotation based on your scope.\n[Order ${s.nameEn}](${orderHref(s.slug)})`,
                ar: `${s.overviewAr}\nوعادة يشمل: ${s.featuresAr.join("، ")}. والمخرجات الدقيقة بتتأكد في عرض السعر حسب نطاق شغلك.\n[اطلب ${s.nameAr}](${orderHref(s.slug)})`,
            },
            suggestions,
            links,
        },
        {
            id: `deep-${id}-who`,
            keywords: {
                en: [
                    `who needs ${s.nameEn}`,
                    `is ${s.nameEn} right for me`,
                    `do i need ${s.nameEn}`,
                    `${s.nameEn} for small business`,
                ],
                ar: [
                    `مين محتاج ${s.nameAr}`,
                    `هل ${s.nameAr} مناسب ليا`,
                    `انا محتاج ${s.nameAr}`,
                    `${s.nameAr} للشركات الصغيرة`,
                ],
            },
            answer: {
                en: `${s.nameEn} suits businesses that want ${s.featuresEn[0].toLowerCase()} handled professionally instead of ad hoc. Tell us about your situation in a free consultation or a [quotation request](${orderHref(s.slug)}) and we will tell you honestly if it fits, or suggest a better option.`,
                ar: `${s.nameAr} مناسب للشركات اللي عايزة ${s.featuresAr[0]} يتعمل باحتراف بدل الشغل العشوائي. قولنا وضعك في استشارة مجانية أو [طلب عرض سعر](${orderHref(s.slug)}) وهنقولك بصراحة لو مناسب ليك أو نقترح خيار أفضل.`,
            },
            suggestions,
            links,
        },
        {
            id: `deep-${id}-process`,
            keywords: {
                en: [
                    `how does ${s.nameEn} work`,
                    `${s.nameEn} process`,
                    `steps for ${s.nameEn}`,
                    `how do we start ${s.nameEn}`,
                ],
                ar: [
                    `ازاي بيتم ${s.nameAr}`,
                    `خطوات ${s.nameAr}`,
                    `نبدأ ${s.nameAr} ازاي`,
                    `طريقة تنفيذ ${s.nameAr}`,
                ],
            },
            answer: {
                en: `For ${s.nameEn}: ${PROCESS_EN}\nStart with a [quotation request](${orderHref(s.slug)}) describing your needs, and our team replies with scope, price and next steps.`,
                ar: `بالنسبة لـ${s.nameAr}: ${PROCESS_AR}\nابدأ بـ[طلب عرض سعر](${orderHref(s.slug)}) واوصف احتياجاتك، وفريقنا هيرد بالنطاق والسعر والخطوات التالية.`,
            },
            suggestions,
            links,
        },
        {
            id: `deep-${id}-timeline`,
            keywords: {
                en: [
                    `how long does ${s.nameEn} take`,
                    `${s.nameEn} timeline`,
                    `${s.nameEn} delivery time`,
                    `when will ${s.nameEn} be ready`,
                ],
                ar: [
                    `${s.nameAr} بياخد وقت قد ايه`,
                    `مدة تنفيذ ${s.nameAr}`,
                    `امتى يخلص ${s.nameAr}`,
                    `تسليم ${s.nameAr} امتى`,
                ],
            },
            answer: {
                en: `The timeline for ${s.nameEn} depends on scope, content readiness and feedback rounds, so we confirm it in the quotation before starting, not as a guess here. Send a [quotation request](${orderHref(s.slug)}) with your target date and we will tell you if it is realistic.`,
                ar: `مدة تنفيذ ${s.nameAr} بتعتمد على النطاق وجاهزية المحتوى وجولات المراجعة، فبنأكدها في عرض السعر قبل البدء مش تخمين هنا. ابعت [طلب عرض سعر](${orderHref(s.slug)}) بالتاريخ اللي مستهدفه وهنقولك لو واقعي.`,
            },
            suggestions,
            links,
        },
        {
            id: `deep-${id}-price`,
            keywords: {
                en: [
                    `how much is ${s.nameEn}`,
                    `${s.nameEn} price`,
                    `${s.nameEn} cost`,
                    `price of ${s.nameEn}`,
                ],
                ar: [
                    `${s.nameAr} بكام`,
                    `سعر ${s.nameAr}`,
                    `تكلفة ${s.nameAr}`,
                    `${s.nameAr} سعره كام`,
                ],
            },
            answer: {
                en: `${s.nameEn} is priced by scope: size, features and timeline change the cost, so there is no honest fixed number without your requirements. Send a [quotation request](${orderHref(s.slug)}) and our team replies with the exact price. The consultation and quotation request are free.`,
                ar: `${s.nameAr} سعره حسب النطاق: الحجم والمميزات والمدة بيغيروا التكلفة، فمفيش رقم ثابت صادق من غير متطلباتك. ابعت [طلب عرض سعر](${orderHref(s.slug)}) وفريقنا هيرد بالسعر الدقيق. والاستشارة وطلب عرض السعر مجانًا.`,
            },
            suggestions,
            links,
        },
        {
            id: `deep-${id}-after`,
            keywords: {
                en: [
                    `${s.nameEn} support after delivery`,
                    `${s.nameEn} revisions`,
                    `${s.nameEn} warranty`,
                    `after ${s.nameEn} is delivered`,
                ],
                ar: [
                    `دعم ${s.nameAr} بعد التسليم`,
                    `تعديلات ${s.nameAr}`,
                    `ضمان ${s.nameAr}`,
                    `بعد تسليم ${s.nameAr}`,
                ],
            },
            answer: {
                en: `After delivery of ${s.nameEn}, support and revision rounds follow what is agreed in your quotation and contract, and our deployment step includes managed support and monitoring. If something breaks or you need changes, contact info@nexitsolu.com or +20 103 162 0990 and the team follows up.`,
                ar: `بعد تسليم ${s.nameAr}، الدعم وجولات التعديل بيكونوا حسب المتفق عليه في عرض السعر والعقد، وخطوة النشر عندنا تشمل الدعم والإدارة والمتابعة. لو حاجة وقفت أو احتجت تعديلات، تواصل على info@nexitsolu.com أو ‎+20 103 162 0990‎ والفريق هيتابع معاك.`,
            },
            suggestions,
            links,
        },
    ]
}

function categoryDeepIntents(c: (typeof CATEGORIES)[number]): NexbotIntent[] {
    const suggestions = sug(["order", "price", "consultation", "contact"])
    const links: NexbotLink[] = [
        { labelEn: c.nameEn, labelAr: c.nameAr, href: c.href },
        { labelEn: "Order a service", labelAr: "اطلب خدمة", href: orderHref(c.slug) },
    ]
    const kinds = [
        {
            suffix: "process",
            en: [`${c.nameEn} process steps`, `${c.nameEn} process`, `steps for ${c.nameEn}`],
            ar: [`ازاي بيتم ${c.nameAr}`, `خطوات ${c.nameAr}`, `طريقة تنفيذ ${c.nameAr}`],
            answerEn: `For ${c.nameEn}: ${PROCESS_EN} Start from the [${c.nameEn} page](${c.href}) or send a [quotation request](${orderHref(c.slug)}).`,
            answerAr: `بالنسبة لـ${c.nameAr}: ${PROCESS_AR} ابدأ من [صفحة ${c.nameAr}](${c.href}) أو ابعت [طلب عرض سعر](${orderHref(c.slug)}).`,
        },
        {
            suffix: "timeline",
            en: [`how long does ${c.nameEn} take`, `${c.nameEn} timeline`, `${c.nameEn} delivery time`],
            ar: [`${c.nameAr} بياخد وقت قد ايه`, `مدة تنفيذ ${c.nameAr}`, `تسليم ${c.nameAr} امتى`],
            answerEn: `Timelines in ${c.nameEn} depend on scope and readiness, so they are confirmed in the quotation before starting. Send a [quotation request](${orderHref(c.slug)}) with your target date.`,
            answerAr: `مدد التنفيذ في ${c.nameAr} بتعتمد على النطاق والجاهزية، فبتتأكد في عرض السعر قبل البدء. ابعت [طلب عرض سعر](${orderHref(c.slug)}) بالتاريخ المستهدف.`,
        },
        {
            suffix: "price",
            en: [`${c.nameEn} pricing`, `${c.nameEn} price`, `${c.nameEn} cost`],
            ar: [`${c.nameAr} بكام`, `سعر ${c.nameAr}`, `تكلفة ${c.nameAr}`],
            answerEn: `${c.nameEn} pricing depends on the exact service and scope. Browse the [${c.nameEn} page](${c.href}), then send a free [quotation request](${orderHref(c.slug)}) for the exact price.`,
            answerAr: `أسعار ${c.nameAr} بتعتمد على الخدمة الدقيقة والنطاق. تصفح [صفحة ${c.nameAr}](${c.href}) وبعدين ابعت [طلب عرض سعر](${orderHref(c.slug)}) مجانًا للسعر الدقيق.`,
        },
        {
            suffix: "who",
            en: [`who needs ${c.nameEn}`, `is ${c.nameEn} right for me`, `do i need ${c.nameEn}`],
            ar: [`مين محتاج ${c.nameAr}`, `هل ${c.nameAr} مناسب ليا`, `انا محتاج ${c.nameAr}`],
            answerEn: `Tell us your situation in a free consultation and we will say honestly whether ${c.nameEn} fits or another service serves you better. Start at [${c.nameEn}](${c.href}) or [contact us](/contact).`,
            answerAr: `قولنا وضعك في استشارة مجانية وهنقولك بصراحة لو ${c.nameAr} مناسب أو خدمة تانية هتخدمك أفضل. ابدأ من [${c.nameAr}](${c.href}) أو [تواصل معنا](/contact).`,
        },
    ]
    return kinds.map((k) => ({
        id: `deep-category-${c.slug}-${k.suffix}`,
        keywords: { en: k.en, ar: k.ar },
        answer: { en: k.answerEn, ar: k.answerAr },
        suggestions,
        links,
    }))
}

interface ManualSpec {
    id: string
    en: string[]
    ar: string[]
    answerEn: string
    answerAr: string
    links?: [string, string, string][]
}

const MANUAL_SPECS: ManualSpec[] = [
    {
        id: "x-website-down",
        en: ["my website is down", "my site is offline", "site not opening", "website stopped working", "website is unreachable"],
        ar: ["موقعي واقع", "الموقع بتاعي واقع", "الموقع مش بيفتح", "موقعي مش شغال", "السيرفر واقع", "الويب سايت واقع"],
        answerAr: "جرّب تفتح الموقع من شبكة تانية عشان تعرف المشكلة عامة ولا على اتصالك بس. لو لسه متوقف، ابعت للدعم رابط الموقع، وقت بداية العطل، ورسالة الخطأ من غير بيانات دخول. لو فيه صفحة معينة بس متأثرة اذكرها.",
        answerEn: "Try another network to see whether the outage is widespread. If it persists, send support the URL, when the problem started and the error message. Mention if only one page is affected. Leave out login details.",
        links: [["Technical support", "الدعم الفني", "/about/tech-support"]],
    },
    {
        id: "x-website-slow",
        en: ["my website is slow", "website loads slowly", "slow website", "my site takes forever to load", "speed up my website"],
        ar: ["الموقع بطيء", "موقعي بطئ", "الموقع تقيل", "الموقع بيحمل ببطء", "الموقع بياخد وقت عشان يفتح", "تسريع موقعي"],
        answerAr: "البطء في كل الصفحات ولا صفحة معينة؟ جرّب نفس الصفحة من الموبايل والكمبيوتر وسجّل وقت ظهور المشكلة. ابعت الرابط والنتيجة للدعم عشان يحدد هل السبب في الصفحة أو الاتصال أو السيرفر قبل ما تغيّر الاستضافة.",
        answerEn: "Is every page slow or just one? Compare the same URL on a phone and computer. Share the URL and when it slows down so support can narrow down page, network or server issues before you change hosting.",
        links: [["Technical support", "الدعم الفني", "/about/tech-support"]],
    },
    {
        id: "x-erp-or-crm",
        en: ["erp vs crm", "crm vs erp", "erp or crm", "difference between erp and crm", "crm or erp"],
        ar: ["الفرق بين ERP و CRM", "ERP ولا CRM", "CRM ولا ERP", "الفرق بين crm و erp", "الفرق بين المخازن واداره العملاء"],
        answerAr: "لو المشكلة إنك بتفقد متابعة العملاء وفرص البيع، ابدأ بـCRM. لو محتاج تربط المخزون والمشتريات والفواتير، بص على ERP. لو محتاج الاتنين، حدّد إزاي صفقة البيع هتتحول لطلب وفاتورة وحركة مخزون.",
        answerEn: "Choose CRM for missed follow-ups and sales opportunities. Consider ERP for stock, purchasing and invoices. If you need both, map how a won deal should become an order, invoice and stock movement.",
        links: [["CRM", "إدارة العملاء", "/services/software/crm"], ["ERP", "إدارة الموارد", "/services/software/erp"]],
    },
    {
        id: "x-project-idea",
        en: ["i only have an idea", "i have a project idea", "i don't know which service i need", "where do i start with my project"],
        ar: ["عندي فكرة مشروع", "مش عارف ابدا منين", "مش عارف اختار انهي خدمة", "عندي فكرة تطبيق", "معايا فكره ومحتاج انفذها"],
        answerAr: "ابدأ بموقف واحد حقيقي. مين هيستخدم الحل، بيعمل إيه دلوقتي، وإيه اللي عايز تسهّله عليه؟ مثلًا لو الطلبات بتضيع في الرسائل، هدف أول نسخة ممكن يكون تسجيل كل طلب ومتابعة حالته. تقدر تبعت الوصف ده في طلب استشارة.",
        answerEn: "Describe one real task, who does it today and what gets in the way. For example, if orders get lost in messages, a first version could capture each order and track its status. Bring that example to a consultation.",
        links: [["Contact the team", "تواصل مع الفريق", "/contact#contact-form"]],
    },
    {
        "answerAr": "أهلا بك، أنا NexBot من NexIT Solutions. اسألني عن خدماتنا أو المتجر أو الطلبات أو عروض الأسعار أو بيانات التواصل.",
        "answerEn": "Hello, I am NexBot from NexIT Solutions. Ask me about our services, the store, orders, quotations, or contact details.",
        "ar": [
            "اهلا نيكس بوت",
            "سلام عليكم عايز مساعدة",
            "ازيك يا نيكس بوت",
            "مرحبا عايز استفسر",
            "هاي عايز اعرف حاجة"
        ],
        "en": [
            "hello nexbot",
            "hi there nexbot",
            "hey nexbot help",
            "good day nexbot",
            "hello i need help"
        ],
        "id": "x-greeting-hello",
        "links": [
            [
                "Our Services",
                "خدماتنا",
                "/services"
            ],
            [
                "Store",
                "المتجر",
                "/store"
            ]
        ]
    },
    {
        "answerAr": "أهلا وسهلا بك في NexIT Solutions. كيف أقدر أساعدك اليوم في خدمة أو منتج أو طلب أو عرض سعر؟",
        "answerEn": "Hello and welcome to NexIT Solutions. How can I help you today with a service, product, order, or quotation?",
        "ar": [
            "صباح الخير عايز استفسر",
            "مساء الخير عايز مساعدة",
            "صباح النور نيكس بوت",
            "مساء النور عايز اعرف",
            "اهلا صباح الخير"
        ],
        "en": [
            "good morning nexbot",
            "good evening nexbot",
            "good afternoon nexbot",
            "morning nexbot help",
            "evening nexbot question"
        ],
        "id": "x-greeting-morning-evening",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ],
            [
                "Request a Quotation",
                "اطلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "answerAr": "أنا بخير، شكرا لسؤالك. أنا جاهز أساعدك في الوصول لخدمة أو منتج أو أوصلك للفريق المناسب.",
        "answerEn": "I am doing well, thank you for asking. I am ready to help you find a service or product, or guide you to the right team.",
        "ar": [
            "ازيك يا نيكس بوت عامل ايه",
            "اخبارك ايه يا نيكس بوت",
            "عامل ايه النهاردة يا نيكس بوت",
            "ازيك يا بوت",
            "اخبارك ايه عايز مساعدة"
        ],
        "en": [
            "how are you nexbot",
            "how is it going nexbot",
            "are you doing well",
            "how are you today bot",
            "whats up nexbot"
        ],
        "id": "x-smalltalk-how-are-you",
        "links": [
            [
                "Our Services",
                "خدماتنا",
                "/services"
            ],
            [
                "Store",
                "المتجر",
                "/store"
            ]
        ]
    },
    {
        "answerAr": "العفو، تحت أمرك. لو احتجت أي حاجة تانية عن NexIT Solutions اسألني هنا أو تواصل مع الفريق مباشرة.",
        "answerEn": "You are welcome. If you need anything else about NexIT Solutions, you can ask me here or contact the team directly.",
        "ar": [
            "شكرا يا نيكس بوت",
            "متشكر على المساعدة",
            "تمام شكرا ليك",
            "مع السلامة شكرا",
            "كده تمام متشكر"
        ],
        "en": [
            "thank you nexbot",
            "thanks for your help bot",
            "goodbye nexbot thanks",
            "that helped thank you",
            "see you later nexbot"
        ],
        "id": "x-smalltalk-thanks-goodbye",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "أنا NexBot، المساعد الآلي الخاص بـ NexIT Solutions. أقدر أجاوب على الأسئلة الشائعة وأوصلك للخدمات أو المتجر أو عروض الأسعار أو للفريق لو محتاج شخص يرد عليك.",
        "answerEn": "I am NexBot, the automated assistant for NexIT Solutions. I can answer common questions and guide you to services, the store, quotations, or the team when you need a person.",
        "ar": [
            "انت مين يا نيكس بوت",
            "انت روبوت ولا انسان",
            "عرفني بنفسك عايز اعرف",
            "انت مساعد الي ازاي",
            "مين انت بالظبط"
        ],
        "en": [
            "who are you nexbot",
            "are you a robot assistant",
            "what is nexbot exactly",
            "are you human or bot",
            "introduce yourself nexbot"
        ],
        "id": "x-identity-who-are-you",
        "links": [
            [
                "Our Services",
                "خدماتنا",
                "/services"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "NexIT Solutions موجودة في القاهرة، مصر، وبتقدم خدمات رقمية وهاردوير واستضافة وVPS ومسرعات تقنية وبرمجيات وخدمات IT مُدارة، بالإضافة لمتجر إلكتروني بالجنيه المصري. تقدر تشوف الخدمات أو تطلب استشارة مجانية لمناقشة احتياجك.",
        "answerEn": "NexIT Solutions is based in Cairo, Egypt, and offers digital services, hardware, hosting and VPS, IT accelerators, software, and managed IT, plus an online store in EGP. You can explore the services or request a free consultation to discuss your needs.",
        "ar": [
            "ايه هي شركة نكست",
            "عايز اعرف عن NexIT Solutions",
            "الشركة دي بتعمل ايه",
            "نبذة عن شركة نكست",
            "فين معلومات الشركة"
        ],
        "en": [
            "what is nexit solutions",
            "tell me about nexit company",
            "what does nexit do",
            "nexit solutions company profile",
            "who is nexit in egypt"
        ],
        "id": "x-identity-company-about",
        "links": [
            [
                "Our Services",
                "خدماتنا",
                "/services"
            ],
            [
                "Store",
                "المتجر",
                "/store"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "مش عندي مواعيد عمل مؤكدة أقدر أقولها هنا ومش هخمن. من فضلك راجع صفحة التواصل أو اتصل على +20 103 162 0990 والفريق هيأكد لك المواعيد الحالية.",
        "answerEn": "I do not have confirmed working hours to share here, so I will not guess. Please check the contact page or call +20 103 162 0990 and the team will confirm the current hours.",
        "ar": [
            "مواعيد العمل امتى",
            "بتفتحوا الساعة كام",
            "شغالين امتى النهاردة",
            "مواعيد الدعم الفني ايه",
            "فين مواعيد الشغل"
        ],
        "en": [
            "what are your working hours",
            "when are you open today",
            "nexit opening hours please",
            "are you open on weekends",
            "what time does support start"
        ],
        "id": "x-hours-working",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "NexIT Solutions موجودة في القاهرة، مصر. لمعرفة العنوان بالتفصيل أو ترتيب زيارة، استخدم صفحة التواصل أو اتصل على +20 103 162 0990 عشان الفريق يأكد لك التفاصيل.",
        "answerEn": "NexIT Solutions is based in Cairo, Egypt. For the exact address or visit arrangements, please use the contact page or call +20 103 162 0990 so the team can confirm the details.",
        "ar": [
            "فين مكان الشركة",
            "عنوان NexIT فين في القاهرة",
            "مكتبكم فين بالظبط",
            "ازاي اوصل لمكانكم",
            "انتو في القاهرة ولا فين"
        ],
        "en": [
            "where is nexit located",
            "nexit address in cairo",
            "where is your office egypt",
            "how to reach your location",
            "are you based in cairo",
            "company address",
            "office location"
        ],
        "id": "x-location-cairo",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "تقدر تتصل بـ NexIT Solutions على +20 103 162 0990، أو تبعت على info@nexitsolu.com للاستفسارات العامة، أو sales@nexitsolu.com للمبيعات. وتقدر كمان تبعت رسالة من صفحة التواصل.",
        "answerEn": "You can call NexIT Solutions on +20 103 162 0990, email info@nexitsolu.com for general enquiries, or sales@nexitsolu.com for sales. You can also send a message from the contact page.",
        "ar": [
            "رقم تليفون الشركة ايه",
            "عايز اكلم خدمة العملاء",
            "ايميل التواصل فين",
            "ازاي اتواصل مع المبيعات",
            "رقمكم كام عايز اتصل"
        ],
        "en": [
            "nexit phone number please",
            "how to contact nexit team",
            "nexit email address info",
            "sales email nexit solutions",
            "call nexit customer support"
        ],
        "id": "x-contact-phone-email",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "NexIT Solutions ذاكرة Microsoft وAWS وGoogle وHostinger ضمن شركائها، وPencil Studio شريك أيضا. لمعرفة ما تغطيه شراكة معينة لمشروعك، تواصل مع الفريق وهيأكد لك التفاصيل.",
        "answerEn": "NexIT Solutions lists Microsoft, AWS, Google, and Hostinger among its partners, and Pencil Studio is a partner as well. For what a specific partnership covers for your project, contact the team and they will confirm the details.",
        "ar": [
            "مين شركاء الشركة",
            "عايز اعرف شركاء NexIT",
            "Pencil Studio شريك ليكم ازاي",
            "شركاء مايكروسوفت وامازون فين",
            "مين الشركاء المذكورين عندكم"
        ],
        "en": [
            "who are nexit partners",
            "nexit microsoft aws google partners",
            "is pencil studio your partner",
            "hostinger partner nexit solutions",
            "listed partners on nexit site"
        ],
        "id": "x-identity-partners",
        "links": [
            [
                "Our Services",
                "خدماتنا",
                "/services"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "أسعار الخدمات بتتحدد حسب نطاق مشروعك، فمفيش سعر واحد أقدر أقوله هنا بصدق. اطلب عرض سعر أو استشارة مجانية والفريق هيسعر احتياجك بالظبط.",
        "answerEn": "Service pricing depends on the scope of your project, so there is no single price I can quote here honestly. Request a quotation or a free consultation and the team will price your exact requirements.",
        "ar": [
            "خدماتكم بكام",
            "عايز اعرف اسعار الخدمات",
            "تكلفة خدمة IT بكام",
            "قائمة اسعار الخدمات فين",
            "السعر بيتحسب ازاي"
        ],
        "en": [
            "how much do your services cost",
            "nexit service pricing general",
            "price list for it services",
            "cost of managed it service",
            "how much is digital service"
        ],
        "id": "x-pricing-services-general",
        "links": [
            [
                "Request a Quotation",
                "اطلب عرض سعر",
                "/quotation/request"
            ],
            [
                "Our Services",
                "خدماتنا",
                "/services"
            ]
        ]
    },
    {
        "answerAr": "أسعار المنتجات معروضة بالجنيه المصري في صفحة كل منتج في المتجر. افتح المنتج اللي مهتم بيه عشان تشوف سعره الحالي قبل الطلب.",
        "answerEn": "Product prices are shown in EGP on each product page in the store. Open the item you are interested in to see its current listed price before ordering.",
        "ar": [
            "المنتج ده بكام",
            "سعر الهاردوير ده كام جنيه",
            "فين سعر المنتج في المتجر",
            "عايز اعرف تمن اللابتوب",
            "بكام القطعة دي"
        ],
        "en": [
            "how much is this product",
            "product price in egp store",
            "check price of hardware item",
            "where is item price shown",
            "price of laptop in store"
        ],
        "id": "x-pricing-product-price",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ]
        ]
    },
    {
        "answerAr": "في المتجر تقدر تدفع كاش عند الاستلام، أو بمحفظة إلكترونية زي Vodafone Cash أو Orange Cash أو Etisalat Cash، أو عن طريق InstaPay. الخيارات المتاحة لطلبك بتظهر أثناء إتمام الشراء.",
        "answerEn": "In the store you can pay by cash on delivery, e-wallet such as Vodafone Cash, Orange Cash, or Etisalat Cash, or InstaPay. The available options for your order are shown during checkout.",
        "ar": [
            "ازاي ادفع تمن الطلب",
            "طرق الدفع المتاحة ايه",
            "عايز ادفع كاش ولا محفظة",
            "الدفع عند الاستلام متاح ازاي",
            "فين وسائل الدفع في المتجر"
        ],
        "en": [
            "what payment methods accepted",
            "how can i pay store order",
            "payment options at checkout egp",
            "do you accept cash instapay wallet",
            "ways to pay nexit store"
        ],
        "id": "x-payment-methods-store",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ]
        ]
    },
    {
        "answerAr": "الدفع بالمحفظة الإلكترونية متاح في المتجر، وبيشمل Vodafone Cash وOrange Cash وEtisalat Cash. اختار خيار المحفظة أثناء إتمام الشراء واتبع التعليمات المعروضة لطلبك، أو تواصل مع الفريق لو واجهتك مشكلة.",
        "answerEn": "E-wallet payment is accepted in the store, including Vodafone Cash, Orange Cash, and Etisalat Cash. Choose the wallet option at checkout and follow the instructions shown for your order, or contact the team if you get stuck.",
        "ar": [
            "عايز ادفع فودافون كاش",
            "الدفع بمحفظة اورانج كاش ازاي",
            "اتصالات كاش متاحة ولا لا",
            "ازاي ادفع بالمحفظة الالكترونية",
            "فين دفع المحفظة في الطلب"
        ],
        "en": [
            "pay with vodafone cash",
            "orange cash payment accepted",
            "etisalat cash wallet payment",
            "e wallet payment how works",
            "mobile wallet checkout option"
        ],
        "id": "x-payment-ewallet",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "InstaPay من خيارات الدفع المتاحة في المتجر. اختاره أثناء إتمام الشراء واتبع تعليمات الدفع المعروضة هناك، وتواصل مع الفريق لو التفاصيل مش واضحة قبل ما تحول.",
        "answerEn": "InstaPay is one of the payment options in the store. Select it at checkout and follow the payment instructions shown there, and contact the team if the details are not clear before you transfer.",
        "ar": [
            "عايز ادفع انستاباي",
            "الدفع بـ InstaPay ازاي",
            "احول انستاباي لمين",
            "فين بيانات انستاباي للدفع",
            "ازاي اكمل طلب بانستاباي"
        ],
        "en": [
            "pay by instapay transfer",
            "instapay payment option store",
            "how to pay instapay order",
            "send instapay for my order",
            "instapay details for payment"
        ],
        "id": "x-payment-instapay",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "أيوه، الدفع كاش عند الاستلام متاح لطلبات المتجر. اختاره أثناء إتمام الشراء، وراجع إجمالي الطلب شامل أي رسوم شحن معروضة هناك قبل التأكيد.",
        "answerEn": "Yes, cash on delivery is available for store orders. Choose it at checkout, and review the order total including any shipping fee shown there before confirming.",
        "ar": [
            "الدفع عند الاستلام متاح",
            "عايز ادفع كاش لما يوصل الطلب",
            "ازاي اختار كاش عند الاستلام",
            "فين خيار الدفع كاش",
            "ادفع عند التسليم بكام"
        ],
        "en": [
            "cash on delivery available",
            "pay cash when order arrives",
            "cod payment option egypt",
            "can i pay at delivery",
            "cash payment store order"
        ],
        "id": "x-payment-cod",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ]
        ]
    },
    {
        "answerAr": "مش أقدر أأكد وجود خصم أو كود ترويجي حالي هنا. راجع المتجر لأي عروض معروضة، ولطلب كبير أو طلب شركات اسأل sales@nexitsolu.com إذا كان في خصم ينطبق على عرض سعرك.",
        "answerEn": "I cannot confirm a current discount or promo code here. Check the store for any listed offers, and for a larger or business order ask sales@nexitsolu.com whether a discount applies to your quotation.",
        "ar": [
            "في خصومات النهاردة ولا لا",
            "عايز كود خصم للمتجر",
            "العروض على المنتجات فين",
            "ازاي اخد خصم على السعر",
            "بكام بعد الخصم"
        ],
        "en": [
            "any discounts or offers today",
            "promo code for store discount",
            "sale offers on hardware products",
            "can i get price discount",
            "special offer for bulk discount"
        ],
        "id": "x-pricing-discounts",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ],
            [
                "Request a Quotation",
                "اطلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "answerAr": "من فضلك راجع التفاصيل في عرض السعر أو الفاتورة PDF، حيث تظهر مبالغ طلبك. لو معاملة الضريبة مش واضحة هناك، تواصل مع الفريق قبل الدفع وهيأكدها لك بالنسبة لمستندك.",
        "answerEn": "Please check the breakdown on your quotation or invoice PDF, where the amounts for your order are shown. If the tax treatment is not clear there, contact the team before paying and they will confirm it for your document.",
        "ar": [
            "السعر شامل الضريبة ولا لا",
            "ضريبة القيمة المضافة بكام",
            "ازاي اعرف الضريبة في الفاتورة",
            "فين تفاصيل الضريبة في عرض السعر",
            "السعر ده بالضريبة"
        ],
        "en": [
            "is vat included in price",
            "tax added on invoice total",
            "vat breakdown on quotation",
            "does price include taxes egypt",
            "invoice tax amount shown where"
        ],
        "id": "x-pricing-vat-tax",
        "links": [
            [
                "Request a Quotation",
                "اطلب عرض سعر",
                "/quotation/request"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "مش عندي خطة تقسيط مؤكدة أقدر أعرضها هنا، فمش هوعدك بيها. تواصل مع sales@nexitsolu.com أو اطلب عرض سعر والفريق هيقولك بصراحة إيه ترتيب الدفع الممكن لطلبك.",
        "answerEn": "I do not have a confirmed installment plan to offer here, so I will not promise one. Contact sales@nexitsolu.com or request a quotation and the team will tell you honestly what payment arrangement is possible for your order.",
        "ar": [
            "عايز ادفع بالتقسيط",
            "التقسيط متاح ازاي",
            "ادفع على دفعات شهرية بكام",
            "فين خيار التقسيط في المتجر",
            "ازاي اقسط تمن المنتج"
        ],
        "en": [
            "can i pay in installments",
            "installment plan for hardware purchase",
            "monthly payments option available",
            "pay later in parts store",
            "financing option for laptop order"
        ],
        "id": "x-pricing-installments",
        "links": [
            [
                "Request a Quotation",
                "اطلب عرض سعر",
                "/quotation/request"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "تقدر تبعت طلب عرض سعر أونلاين بمتطلباتك، والفريق هيجهز لك عرض السعر. اكتب تفاصيل كفاية عشان التسعير يكون مطابق لنطاق شغلك الفعلي.",
        "answerEn": "You can submit a quotation request online with your requirements, and the team will prepare a quotation for you. Include as much detail as you can so the pricing matches your actual scope.",
        "ar": [
            "عايز اطلب عرض سعر",
            "ازاي اطلب كوتيشن لمشروعي",
            "فين فورم عرض السعر",
            "ابعت طلب تسعير ازاي",
            "عايز عرض سعر بكام"
        ],
        "en": [
            "how to request a quotation",
            "get a quote for my project",
            "quotation request form where",
            "ask for price quote service",
            "send quotation request online"
        ],
        "id": "x-quotation-how-to-request",
        "links": [
            [
                "Request a Quotation",
                "اطلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "answerAr": "صلاحية عرض السعر مكتوبة في عرض السعر نفسه، فراجع ملف عرض السعر PDF أولا. لو انتهى أو مفيش تاريخ معروض، تواصل مع الفريق وهيأكده أو يعيد إصداره قبل ما تلتزم.",
        "answerEn": "The validity of a quotation is stated on the quotation itself, so please check your quotation PDF first. If it has expired or no date is shown, contact the team and they will confirm or reissue it before you commit.",
        "ar": [
            "عرض السعر صالح لامتى",
            "الكوتيشن بينتهي امتى",
            "عايز اعرف صلاحية عرض السعر",
            "ازاي اجدد عرض سعر منتهي",
            "فين تاريخ انتهاء العرض"
        ],
        "en": [
            "how long is quotation valid",
            "quotation expiry date validity",
            "quote valid until when",
            "expired quotation still accepted",
            "price quote validity period"
        ],
        "id": "x-quotation-validity",
        "links": [
            [
                "Request a Quotation",
                "اطلب عرض سعر",
                "/quotation/request"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "أي عربون أو دفعة مقدمة بيتحدد حسب النطاق المتفق عليه وبيتأكد في عرض السعر أو من الفريق، مش بقاعدة ثابتة أقدر أقولها هنا. اطلب إنه يكون مكتوب بوضوح في عرض السعر قبل ما توافق عليه.",
        "answerEn": "Any deposit or advance payment depends on the agreed scope and is confirmed in your quotation or by the team, not by a fixed rule I can quote here. Ask for it to be stated clearly in the quotation before you approve it.",
        "ar": [
            "لازم ادفع مقدم ولا لا",
            "الدفعة المقدمة بكام في المية",
            "عايز اعرف العربون المطلوب",
            "ازاي ادفع مقدم المشروع",
            "فين شرط الدفعة الاولى"
        ],
        "en": [
            "is a deposit required upfront",
            "advance payment percentage project",
            "how much deposit for service",
            "pay deposit before work starts",
            "down payment for quotation order"
        ],
        "id": "x-pricing-deposit-advance",
        "links": [
            [
                "Request a Quotation",
                "اطلب عرض سعر",
                "/quotation/request"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "NexIT Solutions بتقدم استشارة مجانية لمناقشة احتياجك قبل ما تلتزم بخدمة. ابعت طلبك من صفحة التواصل أو نموذج عرض السعر والفريق هيرتبها معاك.",
        "answerEn": "NexIT Solutions offers a free consultation to discuss your needs before you commit to a service. Send your request through the contact page or quotation form and the team will arrange it with you.",
        "ar": [
            "عايز استشارة مجانية",
            "الاستشارة ببلاش ولا بكام",
            "ازاي احجز استشارة مجانية",
            "فين طلب الاستشارة",
            "اكلم مستشار امتى مجانا"
        ],
        "en": [
            "free consultation how to book",
            "is consultation really free",
            "book free it consultation",
            "consultation cost before project",
            "talk to consultant for free"
        ],
        "id": "x-pricing-free-consultation",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ],
            [
                "Request a Quotation",
                "اطلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "answerAr": "عروض الأسعار متاحة كمستندات PDF. لو مش لاقي ملف عرض السعر بتاعك، تواصل مع الفريق بتفاصيل عرض السعر وهيساعدك توصل للنسخة الصحيحة.",
        "answerEn": "Quotations are available as PDF documents. If you cannot find the PDF for your quotation, contact the team with your quotation details and they will help you get the correct copy.",
        "ar": [
            "عايز عرض السعر pdf",
            "ازاي انزل ملف الكوتيشن",
            "فين نسخة عرض السعر",
            "ابعتولي العرض ملف",
            "اطبع عرض السعر ازاي"
        ],
        "en": [
            "download quotation pdf document",
            "quotation pdf copy where",
            "get quote as pdf file",
            "print my quotation document",
            "quotation file sent by email"
        ],
        "id": "x-quotation-pdf",
        "links": [
            [
                "Request a Quotation",
                "اطلب عرض سعر",
                "/quotation/request"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "لطلبات الجملة أو الشركات، اطلب عرض سعر بالكميات والمواصفات اللي محتاجها. الفريق هيسعر الطلب كله لشركتك بدل الاعتماد على أسعار القطعة الواحدة في المتجر.",
        "answerEn": "For bulk or corporate orders, request a quotation with the quantities and specifications you need. The team will price the full order for your company rather than relying on single item store prices.",
        "ar": [
            "عايز سعر جملة للشركة",
            "طلب كمية كبيرة بكام",
            "ازاي اخد عرض سعر شركات",
            "فين تسعير الجملة",
            "عايز كوتيشن لعدد كبير"
        ],
        "en": [
            "bulk order pricing for company",
            "corporate hardware bulk quote",
            "wholesale price for many units",
            "business account special pricing",
            "large quantity order discount quote"
        ],
        "id": "x-pricing-bulk-corporate",
        "links": [
            [
                "Request a Quotation",
                "اطلب عرض سعر",
                "/quotation/request"
            ],
            [
                "Store",
                "المتجر",
                "/store"
            ]
        ]
    },
    {
        "answerAr": "تصفح المتجر، وافتح المنتج اللي عايزه، وكمل الشراء ببياناتك وطريقة دفع زي الكاش عند الاستلام أو المحفظة الإلكترونية أو InstaPay. راجع الإجمالي، شامل أي رسوم شحن معروضة عند إتمام الشراء، قبل التأكيد.",
        "answerEn": "Browse the store, open the product you want, and complete checkout with your details and a payment method such as cash on delivery, e-wallet, or InstaPay. Review the total, including any shipping fee shown at checkout, before confirming.",
        "ar": [
            "عايز اطلب من المتجر ازاي",
            "ازاي اشتري منتج اونلاين",
            "خطوات الطلب فين",
            "اطلب هاردوير ازاي",
            "اكمل الشراء منين"
        ],
        "en": [
            "how to order from store",
            "place an order online steps",
            "buy product from nexit store",
            "checkout process store order",
            "order hardware item online"
        ],
        "id": "x-ordering-how-to-order-store",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ]
        ]
    },
    {
        "answerAr": "عملية تنفيذ الخدمة عندنا بتمر بمراحل Discovery ثم Strategy ثم Execution ثم Deployment. ابدأ باستشارة مجانية أو طلب عرض سعر عشان الفريق يفهم نطاق شغلك ويأكد الخطوات التالية لمشروعك.",
        "answerEn": "Our service process follows Discovery, Strategy, Execution, and Deployment. Start with a free consultation or a quotation request so the team can understand your scope and confirm the next steps for your project.",
        "ar": [
            "ازاي بيتم تنفيذ المشروع",
            "مراحل الشغل ايه من البداية",
            "عايز ابدا مشروع معاكم ازاي",
            "خطوات تنفيذ الخدمة فين",
            "بعد عرض السعر بيحصل ايه"
        ],
        "en": [
            "how service project process works",
            "discovery strategy execution deployment steps",
            "start a project with nexit",
            "service delivery process stages",
            "what happens after quotation approval"
        ],
        "id": "x-ordering-service-process",
        "links": [
            [
                "Our Services",
                "خدماتنا",
                "/services"
            ],
            [
                "Request a Quotation",
                "اطلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "answerAr": "تقدر تعمل حساب من صفحة التسجيل باستخدام بياناتك. بعد التسجيل، سجل دخولك عشان تدير ملفك الشخصي وطلباتك والمستندات المرتبطة بيها.",
        "answerEn": "You can create an account from the registration page using your details. After registering, sign in to manage your profile, orders, and related documents.",
        "ar": [
            "عايز اعمل حساب جديد",
            "ازاي اسجل في الموقع",
            "فين صفحة التسجيل",
            "اعمل اكونت ازاي",
            "سجلني عشان اطلب"
        ],
        "en": [
            "create new account register",
            "sign up for nexit account",
            "how to register on website",
            "make account before ordering",
            "registration page where is it"
        ],
        "id": "x-account-register",
        "links": [
            [
                "Register",
                "إنشاء حساب",
                "/register"
            ],
            [
                "Login",
                "تسجيل الدخول",
                "/login"
            ]
        ]
    },
    {
        "answerAr": "استخدم صفحة تسجيل الدخول للدخول ببيانات حسابك. بعد الدخول، تقدر تفتح ملفك الشخصي لمراجعة طلباتك ومعلومات حسابك.",
        "answerEn": "Use the login page to sign in with your account details. Once you are in, you can open your profile to review your orders and account information.",
        "ar": [
            "عايز اسجل دخول ازاي",
            "فين صفحة تسجيل الدخول",
            "ادخل حسابي ازاي",
            "ازاي افتح البروفايل بتاعي",
            "سجل دخولي عشان اطلب"
        ],
        "en": [
            "how to login my account",
            "sign in to nexit account",
            "login page where is it",
            "access my profile account",
            "log in before checkout"
        ],
        "id": "x-account-login",
        "links": [
            [
                "Login",
                "تسجيل الدخول",
                "/login"
            ],
            [
                "My Profile",
                "ملفي الشخصي",
                "/profile"
            ]
        ]
    },
    {
        "answerAr": "روح لصفحة تسجيل الدخول واستخدم خيار استرجاع كلمة المرور لو معروض هناك. لو لسه مش قادر تدخل حسابك، تواصل على info@nexitsolu.com أو اتصل على +20 103 162 0990 وفريق الإدارة هيساعدك تسترجع الدخول بأمان.",
        "answerEn": "Go to the login page and use the password recovery option there if it is shown. If you still cannot access your account, contact info@nexitsolu.com or call +20 103 162 0990 and the admin team will help you recover access safely.",
        "ar": [
            "نسيت كلمة السر ازاي ارجعها",
            "عايز اغير الباسورد المنسي",
            "فين استرجاع كلمة المرور",
            "مش فاكر باسورد الحساب",
            "ازاي اعمل ريست للباسورد"
        ],
        "en": [
            "forgot my account password",
            "reset password login help",
            "cannot remember password account",
            "password recovery link where",
            "lost password sign in problem"
        ],
        "id": "x-account-forgot-password",
        "links": [
            [
                "Login",
                "تسجيل الدخول",
                "/login"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "جرب تكمل الشراء في المتجر واتبع اللي بيطلبه إتمام الشراء. لو طلب حساب، التسجيل سريع، ووجود حساب بيساعدك كمان تتابع الطلبات وتلاقي الفواتير في ملفك الشخصي.",
        "answerEn": "Try completing checkout in the store and follow what the checkout asks for. If it requires an account, registration is quick, and having an account also helps you track orders and find invoices in your profile.",
        "ar": [
            "عايز اطلب من غير حساب",
            "الشراء كزائر متاح ازاي",
            "ازاي اطلب بدون تسجيل",
            "لازم اعمل حساب عشان اشتري",
            "فين الشراء كضيف"
        ],
        "en": [
            "order as guest without account",
            "guest checkout available store",
            "buy without registering account",
            "checkout without sign up",
            "do i need account to order"
        ],
        "id": "x-ordering-guest-checkout",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ],
            [
                "Register",
                "إنشاء حساب",
                "/register"
            ]
        ]
    },
    {
        "answerAr": "سجل دخولك وراجع ملفك الشخصي لمعلومات طلبك. لو الحالة مش واضحة هناك، تواصل مع الفريق بتفاصيل طلبك على +20 103 162 0990 أو info@nexitsolu.com وهيتحققوا لك منه.",
        "answerEn": "Sign in and check your profile for your order information. If the status is not clear there, contact the team with your order details on +20 103 162 0990 or info@nexitsolu.com and they will check it for you.",
        "ar": [
            "عايز اتابع حالة الطلب",
            "طلبي وصل فين دلوقتي",
            "ازاي اعرف حالة الشحن",
            "فين تتبع الطلب بتاعي",
            "الاوردر هيوصل امتى"
        ],
        "en": [
            "track my order status",
            "where is my store order",
            "order tracking update please",
            "check delivery status order",
            "my order arrived or not"
        ],
        "id": "x-ordering-track-order",
        "links": [
            [
                "My Profile",
                "ملفي الشخصي",
                "/profile"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "تواصل مع الفريق في أسرع وقت بتفاصيل طلبك عشان يتحققوا إذا كان لسه ممكن إلغاء طلبك. مش أقدر أأكد الإلغاء هنا قبل ما الإدارة تراجع حالة الطلب.",
        "answerEn": "Contact the team as soon as possible with your order details so they can check whether your order can still be cancelled. I cannot confirm cancellation here until an admin reviews the order status.",
        "ar": [
            "عايز الغي الطلب ازاي",
            "ازاي اكنسل الاوردر",
            "الغي طلبي قبل الشحن",
            "فين الغاء الطلب",
            "عايز اوقف الطلب ده"
        ],
        "en": [
            "cancel my store order",
            "how to cancel order placed",
            "cancel order before delivery",
            "stop my order request",
            "order cancellation process help"
        ],
        "id": "x-ordering-cancel-order",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ],
            [
                "My Profile",
                "ملفي الشخصي",
                "/profile"
            ]
        ]
    },
    {
        "answerAr": "تواصل مع الفريق بسرعة بتفاصيل طلبك والتعديل اللي محتاجه، عشان يتحققوا إيه اللي لسه ممكن يتعدل. التعديلات بتعتمد على حالة الطلب، فلازم الإدارة تأكدها.",
        "answerEn": "Contact the team quickly with your order details and the change you need, so they can check what can still be updated. Changes depend on the order status, so an admin needs to confirm them.",
        "ar": [
            "عايز اعدل الطلب بعد ما طلبت",
            "ازاي اغير عنوان التوصيل",
            "اغير منتج في الاوردر ازاي",
            "رقم التليفون غلط في الطلب",
            "فين تعديل بيانات الطلب"
        ],
        "en": [
            "change my order after placing",
            "edit delivery address order",
            "modify items in my order",
            "update phone number for order",
            "wrong details in checkout order"
        ],
        "id": "x-ordering-change-order",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ],
            [
                "My Profile",
                "ملفي الشخصي",
                "/profile"
            ]
        ]
    },
    {
        "answerAr": "سجل دخولك وافتح ملفك الشخصي لمراجعة وتحديث بيانات الحساب المتاحة هناك. لو في بيان مش بيتعدل من الملف الشخصي، تواصل مع الفريق وهيرشدك.",
        "answerEn": "Sign in and open your profile to review and update the account details available there. If a detail cannot be changed from the profile, contact the team and they will guide you.",
        "ar": [
            "عايز اعدل بيانات البروفايل",
            "ازاي اغير ايميل الحساب",
            "فين تعديل المعلومات الشخصية",
            "احدث رقم التليفون ازاي",
            "اعدادات الحساب فين"
        ],
        "en": [
            "update my profile details",
            "change account email phone",
            "edit personal information profile",
            "profile page account settings",
            "update delivery information account"
        ],
        "id": "x-account-profile-update",
        "links": [
            [
                "My Profile",
                "ملفي الشخصي",
                "/profile"
            ],
            [
                "Login",
                "تسجيل الدخول",
                "/login"
            ]
        ]
    },
    {
        "answerAr": "الاشتراكات بتتجدد يدويا عن طريق الإدارة، فتواصل مع الفريق قبل تاريخ الانتهاء لترتيب التجديد. هيأكدوا لك المبلغ وخطوات الدفع الخاصة باشتراكك.",
        "answerEn": "Subscriptions are renewed manually by the admin, so contact the team before your expiry date to arrange renewal. They will confirm the amount and payment steps for your specific subscription.",
        "ar": [
            "عايز اجدد الاشتراك ازاي",
            "تجديد الاشتراك بيتم ازاي",
            "ازاي ادفع تجديد الاستضافة",
            "فين تجديد الاشتراك بتاعي",
            "امدد الاشتراك امتى وازاي"
        ],
        "en": [
            "how to renew my subscription",
            "subscription renewal by admin",
            "renew hosting subscription manually",
            "pay subscription renewal invoice",
            "extend subscription period request"
        ],
        "id": "x-subscription-manual-renewal",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ],
            [
                "My Profile",
                "ملفي الشخصي",
                "/profile"
            ]
        ]
    },
    {
        "answerAr": "تواريخ انتهاء الاشتراك مطبقة فعليا، فالاشتراك المنتهي ممكن يقف لحد ما يتجدد يدويا عن طريق الإدارة. تواصل مع الفريق بتفاصيل اشتراكك للتحقق من حالته وترتيب التجديد.",
        "answerEn": "Subscription expiry dates are enforced, so an expired subscription may stop until it is renewed manually by the admin. Contact the team with your subscription details to check its status and arrange renewal.",
        "ar": [
            "الاشتراك انتهى هيحصل ايه",
            "عايز اعرف تاريخ انتهاء الاشتراك",
            "الخدمة وقفت بعد الانتهاء ازاي",
            "ازاي افعل اشتراك منتهي",
            "فين تاريخ انتهاء اشتراكي"
        ],
        "en": [
            "subscription expired what happens",
            "expiry date enforced subscription",
            "service stopped after subscription expiry",
            "expired subscription reactivate help",
            "subscription end date check where"
        ],
        "id": "x-subscription-expiry-enforced",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ],
            [
                "My Profile",
                "ملفي الشخصي",
                "/profile"
            ]
        ]
    },
    {
        "answerAr": "سجل دخولك وراجع ملفك الشخصي لطلباتك، والفواتير متاحة كمستندات PDF. لو فاتورة مش موجودة، تواصل مع الفريق بتفاصيل طلبك وهيساعدك توصل للمستند الصحيح.",
        "answerEn": "Sign in and check your profile for your orders, and invoices are available as PDF documents. If an invoice is missing, contact the team with your order details and they will help you locate the correct document.",
        "ar": [
            "عايز اشوف طلباتي وفواتيري",
            "ازاي انزل الفاتورة pdf",
            "فين سجل الطلبات القديمة",
            "فاتورة الشراء فين",
            "اطلع فاتورة الطلب ازاي"
        ],
        "en": [
            "view my orders and invoices",
            "download invoice pdf order",
            "order history in profile",
            "invoice document for purchase",
            "past orders list account"
        ],
        "id": "x-account-orders-invoices",
        "links": [
            [
                "My Profile",
                "ملفي الشخصي",
                "/profile"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "لو لسه موصلكش رد على طلب عرض السعر، تواصل على sales@nexitsolu.com أو اتصل على +20 103 162 0990 بالتفاصيل اللي بعتها. الفريق هيتحقق من الطلب ويحدثك.",
        "answerEn": "If you have not received a reply to your quotation request, contact sales@nexitsolu.com or call +20 103 162 0990 with the details you submitted. The team will check the request and update you.",
        "ar": [
            "عايز اتابع طلب عرض السعر",
            "طلب الكوتيشن وصل ولا لا",
            "الرد على عرض السعر امتى",
            "ازاي اتابع طلب التسعير",
            "فين حالة طلب العرض"
        ],
        "en": [
            "track my quotation request status",
            "quotation request reply when",
            "did you receive my quote request",
            "follow up quotation submitted",
            "quote request confirmation check"
        ],
        "id": "x-quotation-track-status",
        "links": [
            [
                "Request a Quotation",
                "اطلب عرض سعر",
                "/quotation/request"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "اتأكد أولا إنك بتستخدم الإيميل وكلمة المرور الصح في صفحة تسجيل الدخول، وجرب استرجاع كلمة المرور لو محتاج. لو الدخول لسه فاشل، تواصل على info@nexitsolu.com وفريق الإدارة هيساعدك ترجع تدخل حسابك.",
        "answerEn": "First check that you are using the correct email and password on the login page, and try password recovery if needed. If access still fails, contact info@nexitsolu.com and the admin team will help you regain access.",
        "ar": [
            "مش عارف ادخل حسابي ازاي",
            "تسجيل الدخول بيطلع خطا",
            "عايز مساعدة في دخول الحساب",
            "الباسورد مش شغال في الدخول",
            "فين حل مشكلة اللوجين"
        ],
        "en": [
            "cannot login to my account",
            "login error sign in failed",
            "account access problem help",
            "login page not accepting password",
            "locked out of account access"
        ],
        "id": "x-account-login-problem",
        "links": [
            [
                "Login",
                "تسجيل الدخول",
                "/login"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "تقدر تتصفح المنتجات والأقسام المتاحة مباشرة في المتجر. افتح صفحة المنتج عشان تشوف سعره المعروض بالجنيه المصري وتفاصيله قبل الطلب.",
        "answerEn": "You can browse the available products and categories directly in the store. Open a product page to see its listed price in EGP and details before ordering.",
        "ar": [
            "عايز اشوف منتجات المتجر",
            "فين اقسام المنتجات",
            "المتجر بيبيع ايه بالظبط",
            "ازاي ادور على منتج",
            "منتجات الهاردوير فين"
        ],
        "en": [
            "browse store product categories",
            "what products in nexit store",
            "hardware products list store",
            "shop categories available online",
            "find product in store catalog"
        ],
        "id": "x-store-browse-categories",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ]
        ]
    },
    {
        "answerAr": "رسوم الشحن بتظهر عند إتمام الشراء لطلبك قبل ما تأكده. راجع المبلغ ده في إجمالي الطلب، وتواصل مع الفريق لو الرسوم مش واضحة.",
        "answerEn": "Shipping fees are shown at checkout for your order before you confirm it. Review that amount in the order total, and contact the team if the fee is not clear.",
        "ar": [
            "مصاريف الشحن بكام",
            "رسوم التوصيل كام جنيه",
            "ازاي اعرف تكلفة الشحن",
            "الشحن مجاني ولا بفلوس",
            "فين رسوم الشحن في الطلب"
        ],
        "en": [
            "shipping fees how much delivery",
            "delivery charge added checkout",
            "shipping cost for my order",
            "is delivery free or paid",
            "where shipping fee shown"
        ],
        "id": "x-delivery-shipping-fees",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "مش أقدر أوعد بمدة توصيل هنا لأنها بتعتمد على طلبك ووجهته. راجع أي توقيت معروض عند إتمام الشراء، أو تواصل مع الفريق بتفاصيل طلبك للحصول على تحديث مؤكد.",
        "answerEn": "I cannot promise a delivery time here because it depends on your order and destination. Check any timing shown at checkout, or contact the team with your order details for a confirmed update.",
        "ar": [
            "التوصيل بياخد كام يوم",
            "الطلب هيوصل امتى بالظبط",
            "مدة الشحن لمدينتي ايه",
            "ازاي اعرف ميعاد التسليم",
            "فين وقت التوصيل المتوقع"
        ],
        "en": [
            "delivery time how many days",
            "when will order be delivered",
            "shipping duration to my city",
            "how fast is store delivery",
            "expected delivery date order"
        ],
        "id": "x-delivery-time",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "NexIT Solutions موجودة في القاهرة، مصر، وتوفر التوصيل لمنطقتك بالظبط بيتأكد أثناء إتمام الشراء أو من الفريق. ادخل عنوانك عند إتمام الشراء، أو اسأل الفريق قبل الطلب لو منطقتك مش مقبولة.",
        "answerEn": "NexIT Solutions is based in Cairo, Egypt, and delivery availability for your exact area is confirmed during checkout or by the team. Enter your address at checkout, or ask the team before ordering if your area is not accepted.",
        "ar": [
            "بتوصلوا لفين في مصر",
            "التوصيل لمحافظتي متاح ولا لا",
            "عايز شحن للاسكندرية ازاي",
            "بتشحنوا بره القاهرة امتى",
            "فين مناطق التوصيل"
        ],
        "en": [
            "delivery areas in egypt covered",
            "do you deliver to my governorate",
            "shipping to alexandria giza cairo",
            "delivery outside cairo available",
            "which cities delivery service"
        ],
        "id": "x-delivery-areas",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "الموقع بيعرض شارة استرجاع خلال 14 يوم. لأن الشروط ممكن تعتمد على المنتج والطلب، تواصل مع الفريق بتفاصيل طلبك قبل إرجاع أي حاجة عشان الإدارة تأكد الأهلية والخطوات بالظبط.",
        "answerEn": "The site shows a 14-days return badge. Because conditions can depend on the item and order, contact the team with your order details before returning anything so an admin confirms eligibility and the exact steps.",
        "ar": [
            "عايز ارجع منتج اشتريته ازاي",
            "سياسة الاسترجاع 14 يوم ايه",
            "ازاي اعمل مرتجع للطلب",
            "فين شروط الاسترجاع",
            "ارجع القطعة امتى وازاي",
            "استرجاع منتج",
            "ارجع المنتج",
            "استرداد فلوسي"
        ],
        "en": [
            "return policy 14 days item",
            "how to return product purchased",
            "return item within fourteen days",
            "exchange or return store product",
            "returns process for my order"
        ],
        "id": "x-returns-14-days",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "الموقع بيعرض شارة ضمان معتمد وأصلي. شروط الضمان بالظبط بتعتمد على المنتج المحدد، فراجع صفحة المنتج واسأل الفريق يأكد لك الشروط قبل الشراء.",
        "answerEn": "The site shows a certified and original warranty badge. The exact warranty terms depend on the specific product, so check the product page and ask the team to confirm the terms before you buy.",
        "ar": [
            "الضمان على المنتج ايه",
            "المنتج اصلي وبضمان ولا لا",
            "عايز اعرف مدة الضمان",
            "ازاي اتاكد من الضمان",
            "فين تفاصيل الضمان المعتمد"
        ],
        "en": [
            "warranty certified original products",
            "is product under warranty",
            "original warranty badge meaning",
            "warranty period hardware item",
            "guarantee on store products"
        ],
        "id": "x-warranty-certified-original",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "تواصل مع الفريق بتفاصيل طلبك والفاتورة لو متاحة ووصف العطل عشان يتحققوا من ضمان المنتج ده. الإدارة هتأكد خطوات المطالبة بدل ما أخمن الشروط هنا.",
        "answerEn": "Contact the team with your order details, invoice if available, and a description of the fault so they can check the warranty for that product. An admin will confirm the claim steps rather than me guessing the terms here.",
        "ar": [
            "عايز افعل الضمان ازاي",
            "المنتج باظ وهو في الضمان",
            "ازاي اعمل مطالبة ضمان",
            "فين صيانة الضمان",
            "اصلح الجهاز بالضمان امتى"
        ],
        "en": [
            "how to claim product warranty",
            "warranty claim faulty hardware",
            "product stopped working warranty",
            "repair under warranty process",
            "submit warranty request item"
        ],
        "id": "x-warranty-claim",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ],
            [
                "My Profile",
                "ملفي الشخصي",
                "/profile"
            ]
        ]
    },
    {
        "answerAr": "راجع صفحة المنتج في المتجر لمعرفة توفره الحالي قبل الطلب. لو التوفر مش واضح أو محتاج كمية، تواصل على sales@nexitsolu.com والفريق هيأكد لك المخزون.",
        "answerEn": "Check the product page in the store for its current availability before ordering. If availability is unclear or you need a quantity, contact sales@nexitsolu.com and the team will confirm stock for you.",
        "ar": [
            "المنتج ده متوفر ولا لا",
            "عايز اعرف المخزون المتاح",
            "القطعة موجودة في الستوك",
            "ازاي اتاكد من التوفر",
            "فين حالة توفر المنتج"
        ],
        "en": [
            "is this product in stock",
            "stock availability hardware item",
            "check quantity available store",
            "product available to order now",
            "item stock status online"
        ],
        "id": "x-store-stock-availability",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "لو منتج مش متوفر، تواصل على sales@nexitsolu.com باسم المنتج والكمية اللي محتاجها. الفريق يقدر يأكد إذا كان ممكن توفيره أو يقترح بديل متوفر، من غير ما أوعدك بميعاد رجوع للمخزون.",
        "answerEn": "If an item is out of stock, contact sales@nexitsolu.com with the product name and quantity you need. The team can confirm whether it can be sourced or suggest an available alternative, without me promising a restock date.",
        "ar": [
            "المنتج خلصان عايز اطلبه ازاي",
            "هيتوفر امتى تاني",
            "ازاي اعرف لما يرجع الستوك",
            "عايز بديل لمنتج مش متوفر",
            "فين طلب منتج ناقص"
        ],
        "en": [
            "product out of stock request",
            "item unavailable when restock",
            "notify me product available",
            "order out of stock hardware",
            "alternative for unavailable product"
        ],
        "id": "x-store-out-of-stock",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ],
            [
                "Request a Quotation",
                "اطلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "answerAr": "قول للفريق ميزانيتك بالجنيه المصري واستخدامك الأساسي والمواصفات الضرورية، ويقدروا يرشدوك لخيارات مناسبة في المتجر. وتقدر كمان تتصفح المتجر الأول وتسأل عن موديل محدد قبل الطلب.",
        "answerEn": "Tell the team your budget in EGP, main use, and must-have specifications, and they can point you to suitable options in the store. You can also browse the store first and ask about a specific model before ordering.",
        "ar": [
            "عايز اشتري لابتوب اختار ازاي",
            "انصحني بلابتوب للشغل",
            "بكام لابتوب مناسب للدراسة",
            "ازاي اقارن مواصفات اللابتوب",
            "فين لابتوبات المتجر المناسبة"
        ],
        "en": [
            "which laptop should i buy",
            "laptop recommendation for work study",
            "help choose laptop specifications",
            "best laptop budget advice store",
            "compare laptops for office use"
        ],
        "id": "x-product-advice-laptop",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "لتجهيز مكتب، اطلب عرض سعر أو استشارة مجانية بعدد فريقك ومكانك واللي محتاج تشغله. الفريق يقدر يرشح الهاردوير والخدمات المرتبطة مع بعض بدل ما تخمن منتج منتج.",
        "answerEn": "For an office setup, request a quotation or free consultation with your team size, location, and what you need to run. The team can recommend hardware and related services together instead of you guessing item by item.",
        "ar": [
            "عايز اجهز مكتب بالهاردوير ازاي",
            "انصحني باجهزة للشركة",
            "بكام تجهيز مكتب كامل",
            "ازاي اختار كمبيوترات وطابعات",
            "فين استشارة تجهيز المكتب"
        ],
        "en": [
            "hardware advice for office setup",
            "equipment needed new office it",
            "choose computers printers office",
            "it hardware recommendation company",
            "office network hardware advice"
        ],
        "id": "x-product-advice-office-hardware",
        "links": [
            [
                "Request a Quotation",
                "اطلب عرض سعر",
                "/quotation/request"
            ],
            [
                "Our Services",
                "خدماتنا",
                "/services"
            ]
        ]
    },
    {
        "answerAr": "الخدمات الرقمية من مجالات خدمات NexIT Solutions، جنب الهاردوير والاستضافة وVPS والمسرعات التقنية والبرمجيات وخدمات IT المُدارة. شوف صفحة الخدمات، وبعدين اطلب استشارة مجانية أو عرض سعر لاحتياجك الرقمي بالظبط.",
        "answerEn": "Digital is one of the service areas at NexIT Solutions, alongside hardware, hosting and VPS, IT accelerators, software, and managed IT. Explore the services page, then request a free consultation or quotation for your exact digital need.",
        "ar": [
            "الخدمات الرقمية عندكم ايه",
            "عايز خدمة ديجيتال ازاي",
            "بكام خدمة رقمية للشركة",
            "ازاي اطلب حل رقمي",
            "فين تفاصيل الخدمات الرقمية"
        ],
        "en": [
            "digital services what included",
            "nexit digital solutions offer",
            "website digital service request",
            "digital transformation service help",
            "online digital service consultation"
        ],
        "id": "x-services-digital",
        "links": [
            [
                "Our Services",
                "خدماتنا",
                "/services"
            ],
            [
                "Request a Quotation",
                "اطلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "answerAr": "الاستضافة وVPS من مجالات خدمات NexIT Solutions. ابعت متطلبات موقعك أو السيرفر في طلب عرض سعر، وخلي بالك إن الاشتراكات بتتجدد يدويا عن طريق الإدارة وتاريخ الانتهاء مطبق.",
        "answerEn": "Hosting and VPS is one of the service areas at NexIT Solutions. Share your website or server requirements in a quotation request, and note that subscriptions are renewed manually by the admin with expiry enforced.",
        "ar": [
            "عايز استضافة او VPS ازاي",
            "بكام سيرفر VPS عندكم",
            "ازاي اطلب هوستنج لموقعي",
            "فين خطط الاستضافة",
            "اجدد استضافة السيرفر امتى"
        ],
        "en": [
            "hosting and vps services offer",
            "buy vps server hosting egypt",
            "website hosting plan request",
            "vps subscription renewal hosting",
            "server hosting quotation needed"
        ],
        "id": "x-services-hosting-vps",
        "links": [
            [
                "Our Services",
                "خدماتنا",
                "/services"
            ],
            [
                "Request a Quotation",
                "اطلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "answerAr": "خدمات IT المُدارة والبرمجيات من مجالات خدمات NexIT Solutions للشركات اللي محتاجة دعم مستمر أو حل برمجي. اطلب استشارة مجانية أو عرض سعر بوضعك الحالي وأهدافك عشان الفريق يحدد النطاق صح.",
        "answerEn": "Managed IT and software are service areas at NexIT Solutions for businesses that need ongoing support or a software solution. Request a free consultation or quotation with your current setup and goals so the team can scope it properly.",
        "ar": [
            "عايز خدمة IT مدارة للشركة",
            "ازاي اطلب برمجيات مخصصة",
            "بكام دعم فني مدارة",
            "فين خدمات السوفتوير",
            "عايز ادارة تقنية خارجية ازاي"
        ],
        "en": [
            "managed it services for company",
            "software service development request",
            "it support managed service offer",
            "custom software solution quotation",
            "outsource it management help"
        ],
        "id": "x-services-managed-it-software",
        "links": [
            [
                "Our Services",
                "خدماتنا",
                "/services"
            ],
            [
                "Request a Quotation",
                "اطلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "answerAr": "افتح صفحتي المنتجين في المتجر لمقارنة مواصفاتهم وأسعارهم المعروضة بالجنيه المصري. لو الفرق لاستخدامك لسه مش واضح، ابعت للفريق اسمي المنتجين وطريقة استخدامك ليهم.",
        "answerEn": "Open both product pages in the store to compare their listed specifications and prices in EGP. If the difference for your use case is still unclear, send the team the two product names and how you will use them.",
        "ar": [
            "عايز اقارن منتجين ازاي",
            "الفرق بين الموديلين ايه",
            "انهي مواصفات احسن ليا",
            "فين مواصفات المنتج بالتفصيل",
            "ازاي اختار بين قطعتين"
        ],
        "en": [
            "compare two products specifications",
            "difference between these hardware models",
            "which product specs better choice",
            "product specifications details where",
            "help compare store items"
        ],
        "id": "x-product-advice-compare-specs",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "آسف إن تجربتك مكانتش كويسة. من فضلك تواصل مع الفريق على +20 103 162 0990 أو info@nexitsolu.com بتفاصيل طلبك أو خدمتك عشان الإدارة تراجع الشكوى وتتابع معاك.",
        "answerEn": "I am sorry you had a bad experience. Please contact the team on +20 103 162 0990 or info@nexitsolu.com with your order or service details so an admin can review the complaint and follow up with you.",
        "ar": [
            "عايز اعمل شكوى ازاي",
            "مش راضي عن الخدمة",
            "عندي مشكلة في الطلب عايز حل",
            "ازاي ابلغ عن شكوى",
            "فين تقديم الشكاوى"
        ],
        "en": [
            "i have a complaint nexit",
            "unhappy with service experience",
            "complaint about my order service",
            "report a problem complaint",
            "bad experience need resolution"
        ],
        "id": "x-complaint-general",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "فاهم إن التأخير مزعج. تواصل مع الفريق بتفاصيل طلبك على +20 103 162 0990 أو info@nexitsolu.com عشان يتحققوا من الحالة الفعلية ويحدثوك، بدل ما أخمن ميعاد جديد.",
        "answerEn": "I understand the delay is frustrating. Contact the team with your order details on +20 103 162 0990 or info@nexitsolu.com so they can check the actual status and update you, rather than me guessing a new date.",
        "ar": [
            "طلبي اتاخر عايز حل",
            "الاوردر لسه موصلش امتى هييجي",
            "ازاي اشتكي من تاخير الشحن",
            "فين طلبي المتاخر",
            "التوصيل اتاخر عليا"
        ],
        "en": [
            "my order is delayed complaint",
            "order late not delivered yet",
            "delivery delay problem help",
            "waiting too long for order",
            "late shipment complaint store"
        ],
        "id": "x-complaint-delayed-order",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ],
            [
                "My Profile",
                "ملفي الشخصي",
                "/profile"
            ]
        ]
    },
    {
        "answerAr": "من فضلك تواصل مع الفريق بسرعة بتفاصيل طلبك وصور المنتج الغلط أو التالف لو ممكن. الإدارة هتراجعه وتأكد الخطوة التالية حسب عملية الاسترجاع أو الضمان المنطبقة.",
        "answerEn": "Please contact the team promptly with your order details and photos of the wrong or damaged item if possible. An admin will review it and confirm the next step under the applicable return or warranty process.",
        "ar": [
            "وصلني منتج غلط ازاي احلها",
            "المنتج وصل مكسور عايز حل",
            "ازاي اشتكي من منتج تالف",
            "فين حل الطلب الغلط",
            "القطعة وصلت بايظة امتى تتبدل"
        ],
        "en": [
            "received wrong item order",
            "product arrived damaged broken",
            "wrong product delivered complaint",
            "damaged hardware received help",
            "item not as ordered problem"
        ],
        "id": "x-complaint-wrong-damaged",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ],
            [
                "My Profile",
                "ملفي الشخصي",
                "/profile"
            ]
        ]
    },
    {
        "answerAr": "تقدر تطلب التصعيد بالتواصل على info@nexitsolu.com أو الاتصال على +20 103 162 0990 وتوضيح إنك عايز مراجعة مدير أو إدارة. ضيف تفاصيل طلبك أو خدمتك عشان يراجعوا الحالة كاملة.",
        "answerEn": "You can ask for escalation by contacting info@nexitsolu.com or calling +20 103 162 0990 and clearly stating that you want a manager or admin review. Include your order or service details so they can review the full case.",
        "ar": [
            "عايز اصعد المشكلة لمدير",
            "ازاي اكلم المدير المسؤول",
            "فين تصعيد الشكوى",
            "عايز مراجعة من الادارة",
            "المشكلة متحلتش اصعدها ازاي"
        ],
        "en": [
            "escalate issue to manager",
            "speak to manager complaint",
            "supervisor escalation request please",
            "manager review my problem",
            "escalation for unresolved issue"
        ],
        "id": "x-escalation-manager",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "طبعا. تقدر توصل لشخص في NexIT Solutions بالاتصال على +20 103 162 0990 أو الإيميل على info@nexitsolu.com، وللمبيعات تقدر تستخدم sales@nexitsolu.com.",
        "answerEn": "Of course. You can reach a person at NexIT Solutions by calling +20 103 162 0990 or emailing info@nexitsolu.com, and for sales you can use sales@nexitsolu.com.",
        "ar": [
            "عايز اكلم انسان حقيقي",
            "وصلني بخدمة العملاء ازاي",
            "مش عايز بوت عايز موظف",
            "ازاي اكلم شخص من الفريق",
            "فين الدعم البشري"
        ],
        "en": [
            "talk to human agent please",
            "connect me to real person",
            "human support instead of bot",
            "speak with customer service person",
            "live agent help request"
        ],
        "id": "x-human-agent",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "لعطل عاجل، اتصل على +20 103 162 0990 فورا واشرح إيه اللي واقع وتأثيره على الشغل. وابعت كمان على info@nexitsolu.com بالتفاصيل عشان الحالة تكون موثقة عند الفريق.",
        "answerEn": "For an urgent outage, call +20 103 162 0990 right away and explain what is down and its business impact. Also email info@nexitsolu.com with the details so the team has the case in writing.",
        "ar": [
            "عندي عطل عاجل النظام وقع",
            "السيرفر واقع عايز مساعدة بسرعة",
            "الموقع مش شغال دي حالة طارئة",
            "ازاي اطلب دعم عاجل",
            "فين رقم الطوارئ الفنية"
        ],
        "en": [
            "urgent system down emergency",
            "server down need urgent help",
            "website offline emergency support",
            "it emergency business stopped",
            "critical issue need immediate support"
        ],
        "id": "x-urgent-it-down",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "تواصل على sales@nexitsolu.com أو اتصل على +20 103 162 0990 قبل الطلب واشرح درجة الاستعجال. الفريق هيأكد المخزون وإيه التوصيل الممكن فعليا، عشان متعتمدش على مدة متخمنة.",
        "answerEn": "Contact sales@nexitsolu.com or call +20 103 162 0990 before ordering and explain how urgent it is. The team will confirm stock and what delivery is actually possible, so you do not rely on a guessed timeline.",
        "ar": [
            "عايز طلب مستعجل بسرعة",
            "محتاج المنتج النهاردة ازاي",
            "ازاي اطلب توصيل سريع",
            "فين الطلب العاجل",
            "عايز بديل هاردوير فورا"
        ],
        "en": [
            "urgent order needed quickly",
            "need product today urgently",
            "rush order request hardware",
            "fast delivery urgent purchase",
            "emergency hardware replacement order"
        ],
        "id": "x-urgent-order-needed",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ],
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "answerAr": "معالجة استرداد المبلغ بتعتمد على طلبك وطريقة الدفع ومراجعة الإدارة، فمش أقدر أوعد بمبلغ أو توقيت هنا. تواصل مع الفريق بتفاصيل طلبك ودفعك وهيأكدوا العملية لحالتك.",
        "answerEn": "Refund handling depends on your order, payment method, and the admin review, so I cannot promise an amount or timing here. Contact the team with your order and payment details and they will confirm the process for your case.",
        "ar": [
            "عايز استرد فلوسي ازاي",
            "الريفند بيتم امتى",
            "ازاي اخد فلوس الطلب الملغي",
            "فين عملية استرداد المبلغ",
            "دفعت وعايز الفلوس ترجع"
        ],
        "en": [
            "refund request for my order",
            "money back complaint process",
            "how refund is processed payment",
            "refund after return approved",
            "paid but order cancelled refund"
        ],
        "id": "x-complaint-refund",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ],
            [
                "My Profile",
                "ملفي الشخصي",
                "/profile"
            ]
        ]
    },
    {
        "answerAr": "من فضلك ابعت التفاصيل على info@nexitsolu.com، شاملة الخدمة والمتفق عليه وإيه اللي مش مطابق، أو اتصل على +20 103 162 0990. الإدارة تقدر بعدها تراجع الحالة مقابل عرض السعر أو الاتفاق بتاعك.",
        "answerEn": "Please send the details to info@nexitsolu.com, including the service, what was agreed, and what is not matching, or call +20 103 162 0990. An admin can then review the case against your quotation or agreement.",
        "ar": [
            "عايز اشتكي من جودة المشروع",
            "الخدمة مش زي الاتفاق ازاي احلها",
            "ازاي ابلغ عن مشكلة تنفيذ",
            "فين شكوى جودة الخدمة",
            "مش راضي عن الدعم الفني"
        ],
        "en": [
            "complaint about project quality",
            "service not as agreed problem",
            "project delivery quality complaint",
            "unhappy with managed it service",
            "software service issue complaint"
        ],
        "id": "x-complaint-service-quality",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ],
            [
                "Our Services",
                "خدماتنا",
                "/services"
            ]
        ]
    },
    {
        "answerAr": "شكرا إنك عايز تشارك ملاحظاتك. ابعتها من صفحة التواصل أو على info@nexitsolu.com، وضيف أي مرجع طلب أو خدمة لو مرتبطة بحالة محددة.",
        "answerEn": "Thank you for wanting to share feedback. Send it through the contact page or to info@nexitsolu.com, and include any order or service reference if it relates to a specific case.",
        "ar": [
            "عايز ابعت ملاحظة او اقتراح",
            "ازاي اوصل رايي للفريق",
            "عندي اقتراح لتحسين الخدمة",
            "فين ارسال التقييم",
            "عايز اقول رايي في المتجر"
        ],
        "en": [
            "send feedback suggestion nexit",
            "suggestion to improve service",
            "feedback about website store experience",
            "share opinion with nexit team",
            "idea for nexit improvement"
        ],
        "id": "x-feedback-suggestion",
        "links": [
            [
                "Contact Us",
                "اتصل بنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-sub-renew-manual",
        "en": [
            "how do i renew my subscription manually",
            "renew my hosting subscription",
            "my subscription is about to expire how to renew",
            "renew vps subscription payment",
            "subscription renewal invoice pdf"
        ],
        "ar": [
            "ازاي اجدد الاشتراك بتاعي",
            "عايز اجدد اشتراك الاستضافة",
            "الاشتراك قرب يخلص اجدده ازاي",
            "تجديد اشتراك السيرفر والدفع",
            "فاتورة تجديد الاشتراك pdf"
        ],
        "answerEn": "Subscription renewal at NexIT is manual, not automatic. Contact us before the expiry date on +20 103 162 0990 or sales@nexitsolu.com, confirm the plan you want to keep, and the admin team will issue the invoice (available as a PDF) and extend the subscription once payment is confirmed.",
        "answerAr": "تجديد الاشتراك في NexIT يدوي وليس تلقائيا. تواصل معنا قبل تاريخ الانتهاء على ‎+20 103 162 0990‎ أو sales@nexitsolu.com، وأكد الخطة التي تريد الاستمرار عليها، وسيصدر فريق الإدارة الفاتورة (متاحة بصيغة PDF) ويمدد الاشتراك بعد تأكيد الدفع.",
        "links": [
            [
                "Hosting and VPS",
                "الاستضافة والخوادم الافتراضية",
                "/services/hosting-vps"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-sub-expired-access",
        "en": [
            "what happens when my subscription expires",
            "my subscription expired and service stopped",
            "expired hosting subscription access",
            "will my website stop after expiry",
            "subscription expiry enforced"
        ],
        "ar": [
            "ايه اللي هيحصل لما الاشتراك يخلص",
            "الاشتراك انتهى والخدمة وقفت",
            "الموقع هيقف بعد انتهاء الاشتراك",
            "اشتراكي خلص وعايز ارجع الخدمة",
            "انتهاء الاشتراك ووقف الخدمة"
        ],
        "answerEn": "Expiry is enforced, so an expired subscription can stop the related service until it is renewed. If your service has already stopped, contact the admin team right away on +20 103 162 0990 or info@nexitsolu.com so they can check the account status and confirm the renewal steps and any data position before you pay.",
        "answerAr": "يتم تطبيق انتهاء الاشتراك فعليا، لذلك قد تتوقف الخدمة المرتبطة به حتى يتم التجديد. إذا توقفت خدمتك بالفعل، تواصل مع فريق الإدارة فورا على ‎+20 103 162 0990‎ أو info@nexitsolu.com لفحص حالة الحساب وتأكيد خطوات التجديد ووضع البيانات قبل الدفع.",
        "links": [
            [
                "Hosting and VPS",
                "الاستضافة والخوادم الافتراضية",
                "/services/hosting-vps"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-vps-upgrade-plan",
        "en": [
            "upgrade my vps plan resources",
            "increase vps ram and cpu",
            "my vps is too small upgrade",
            "move to a bigger vps plan",
            "vps upgrade cost quotation"
        ],
        "ar": [
            "عايز اكبر خطة الـ vps",
            "ازود رامات ومعالج السيرفر ازاي",
            "السيرفر بقى صغير وعايز ارقيه",
            "الترقية لخطة vps اكبر",
            "سعر ترقية خطة السيرفر"
        ],
        "answerEn": "Tell us your current plan and what is running out (CPU, RAM, storage or bandwidth) and we will check the right upgrade path, including whether a restart or migration window is needed. The exact price depends on the target plan, so request a quotation and the admin team will confirm it in writing before any change.",
        "answerAr": "أخبرنا بخطتك الحالية وما الذي ينفد لديك (المعالج أو الذاكرة أو التخزين أو نقل البيانات) وسنفحص مسار الترقية المناسب، بما في ذلك ما إذا كانت هناك حاجة لإعادة تشغيل أو نافذة ترحيل. السعر الدقيق يعتمد على الخطة المستهدفة، لذا اطلب عرض سعر وسيؤكده فريق الإدارة كتابة قبل أي تغيير.",
        "links": [
            [
                "VPS hosting",
                "استضافة VPS",
                "/services/hosting-vps/vps"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-hosting-downgrade-plan",
        "en": [
            "downgrade my hosting plan",
            "move to a smaller cheaper hosting plan",
            "reduce vps resources plan",
            "can i downgrade at renewal",
            "hosting plan downgrade conditions"
        ],
        "ar": [
            "عايز انزل لخطة استضافة اصغر",
            "تقليل موارد السيرفر والخطة",
            "ينفع اخفض الخطة عند التجديد",
            "خطة ارخص للاستضافة بتاعتي",
            "شروط تخفيض خطة الاستضافة"
        ],
        "answerEn": "A downgrade is usually handled at renewal and depends on your actual usage, storage and whether the smaller plan can safely run your workload. Send your account details to sales@nexitsolu.com and the admin team will review usage first, then confirm in writing whether the downgrade is safe and what it changes.",
        "answerAr": "يتم التعامل مع تخفيض الخطة عادة عند التجديد، ويعتمد على استخدامك الفعلي والتخزين وما إذا كانت الخطة الأصغر تستطيع تشغيل عملك بأمان. أرسل بيانات حسابك إلى sales@nexitsolu.com وسيراجع فريق الإدارة الاستخدام أولا، ثم يؤكد كتابة ما إذا كان التخفيض آمنا وما الذي سيتغير.",
        "links": [
            [
                "Hosting and VPS",
                "الاستضافة والخوادم الافتراضية",
                "/services/hosting-vps"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-domain-register-transfer",
        "en": [
            "register a new domain name",
            "transfer my domain to nexit",
            "buy a domain for my company",
            "domain registration egypt company",
            "move domain from another registrar"
        ],
        "ar": [
            "عايز احجز دومين جديد",
            "انقل الدومين بتاعي عندكم ازاي",
            "شراء نطاق لشركتي",
            "تسجيل دومين لشركة في مصر",
            "نقل النطاق من شركة تانية"
        ],
        "answerEn": "A domain is your website address, such as yourcompany.com. Share the exact name and extension you want, or your current registrar details if you are transferring, and the admin team will check availability and the transfer requirements, then confirm the price and steps in a quotation before anything is registered or moved.",
        "answerAr": "النطاق هو عنوان موقعك، مثل yourcompany.com. شارك الاسم والامتداد المطلوبين بالضبط، أو بيانات المسجل الحالي إذا كنت تنقل النطاق، وسيفحص فريق الإدارة التوفر ومتطلبات النقل، ثم يؤكد السعر والخطوات في عرض سعر قبل تسجيل أو نقل أي شيء.",
        "links": [
            [
                "Hosting and VPS",
                "الاستضافة والخوادم الافتراضية",
                "/services/hosting-vps"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-domain-renewal-expiry",
        "en": [
            "renew my domain before it expires",
            "what happens if domain expires",
            "domain renewal reminder expiry date",
            "my domain expired can i recover it",
            "domain renewal price quotation"
        ],
        "ar": [
            "اجدد الدومين قبل ما يخلص ازاي",
            "ايه اللي يحصل لو الدومين انتهى",
            "تاريخ انتهاء النطاق والتجديد",
            "الدومين انتهى ينفع ارجعه",
            "سعر تجديد الدومين"
        ],
        "answerEn": "Do not wait until a domain expires, because recovery after expiry depends on the registrar and the extension and may not be possible. Send us the domain name and the admin team will confirm its expiry date, renewal price and the deadline you need to pay by, in writing.",
        "answerAr": "لا تنتظر حتى ينتهي النطاق، لأن الاسترداد بعد الانتهاء يعتمد على المسجل والامتداد وقد لا يكون ممكنا. أرسل لنا اسم النطاق وسيؤكد فريق الإدارة تاريخ انتهائه وسعر التجديد والموعد النهائي للدفع، كتابة.",
        "links": [
            [
                "Hosting and VPS",
                "الاستضافة والخوادم الافتراضية",
                "/services/hosting-vps"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-business-email-setup",
        "en": [
            "set up business email on my domain",
            "create company email addresses",
            "professional email for my team",
            "email hosting with my domain name",
            "info and sales email setup"
        ],
        "ar": [
            "عايز اعمل ايميلات للشركة على الدومين",
            "انشاء بريد اعمال لفريقي",
            "ايميل احترافي باسم الشركة",
            "استضافة بريد على النطاق بتاعي",
            "اعداد ايميل info و sales"
        ],
        "answerEn": "We can set up business email on your own domain, for example info@ and sales@ addresses for your team. Tell us the domain, how many mailboxes you need and who will administer them, and we will confirm the plan, setup steps and price in a quotation. Our own team can also be reached at info@nexitsolu.com and sales@nexitsolu.com.",
        "answerAr": "يمكننا إعداد بريد أعمال على نطاقك الخاص، مثل عناوين info@ و sales@ لفريقك. أخبرنا بالنطاق وعدد صناديق البريد المطلوبة ومن سيديرها، وسنؤكد الخطة وخطوات الإعداد والسعر في عرض سعر. ويمكنك أيضا التواصل مع فريقنا على info@nexitsolu.com و sales@nexitsolu.com.",
        "links": [
            [
                "Business email",
                "بريد الأعمال",
                "/services/hosting-vps/email"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-email-mailbox-storage-users",
        "en": [
            "add more email users mailboxes",
            "email mailbox storage full",
            "increase email storage space",
            "how many mailboxes in email plan",
            "shared mailbox for support team"
        ],
        "ar": [
            "ازود عدد ايميلات الموظفين ازاي",
            "صندوق البريد مليان والمساحة خلصت",
            "تكبير مساحة الايميل",
            "الخطة فيها كام صندوق بريد",
            "ايميل مشترك لفريق الدعم"
        ],
        "answerEn": "Mailbox count and storage depend on the email plan you choose, and a full mailbox usually needs either cleanup, archiving or a larger plan. Send the domain and current usage to the admin team and they will confirm the available options and price before changing anything, so no mail is lost in the process.",
        "answerAr": "يعتمد عدد صناديق البريد والمساحة على خطة البريد التي تختارها، وصندوق البريد الممتلئ يحتاج عادة إلى تنظيف أو أرشفة أو خطة أكبر. أرسل النطاق والاستخدام الحالي إلى فريق الإدارة وسيؤكد الخيارات المتاحة والسعر قبل تغيير أي شيء، حتى لا يفقد أي بريد أثناء العملية.",
        "links": [
            [
                "Business email",
                "بريد الأعمال",
                "/services/hosting-vps/email"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-backup-schedule-restore",
        "en": [
            "how do backups work for my website",
            "restore my website from backup",
            "backup schedule for vps server",
            "i deleted files restore backup",
            "automatic backup hosting plan"
        ],
        "ar": [
            "النسخ الاحتياطي للموقع بيشتغل ازاي",
            "عايز ارجع الموقع من نسخة احتياطية",
            "جدول باك اب للسيرفر",
            "مسحت ملفات وعايز استرجعها",
            "نسخ احتياطي تلقائي في الاستضافة"
        ],
        "answerEn": "A backup is a saved copy of your files and data that can be restored if something is deleted or breaks. What is backed up, how often and how a restore is requested depends on your plan, so ask the admin team to confirm your exact backup coverage in writing. If you need a restore now, contact us immediately on +20 103 162 0990 and do not overwrite the current data.",
        "answerAr": "النسخة الاحتياطية هي نسخة محفوظة من ملفاتك وبياناتك يمكن استعادتها إذا حذف شيء أو تعطل. ما يتم نسخه وعدد المرات وطريقة طلب الاستعادة يعتمد على خطتك، لذا اطلب من فريق الإدارة تأكيد تغطية النسخ الاحتياطي الخاصة بك كتابة. وإذا كنت تحتاج استعادة الآن، تواصل معنا فورا على ‎+20 103 162 0990‎ ولا تستبدل البيانات الحالية.",
        "links": [
            [
                "Hosting and VPS",
                "الاستضافة والخوادم الافتراضية",
                "/services/hosting-vps"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-backup-retention-testing",
        "en": [
            "how long are backups kept retention",
            "test backup restore before disaster",
            "backup retention policy days",
            "offsite backup copy separate location",
            "database backup for my application"
        ],
        "ar": [
            "الباك اب بيتحفظ قد ايه",
            "تجربة استرجاع النسخة الاحتياطية",
            "مدة الاحتفاظ بالنسخ الاحتياطية",
            "نسخة احتياطية بره السيرفر",
            "باك اب لقاعدة بيانات التطبيق"
        ],
        "answerEn": "Retention period, offsite copies and restore testing are plan and setup dependent, so we will not guess them here. In a free consultation we can review what your business can afford to lose, then the admin team will put the agreed backup scope, retention and restore process in writing in the quotation.",
        "answerAr": "مدة الاحتفاظ والنسخ الخارجية واختبار الاستعادة تعتمد على الخطة والإعداد، لذلك لن نخمنها هنا. في استشارة مجانية يمكننا مراجعة ما تستطيع شركتك تحمل فقدانه، ثم سيضع فريق الإدارة نطاق النسخ الاحتياطي المتفق عليه ومدة الاحتفاظ وعملية الاستعادة كتابة في عرض السعر.",
        "links": [
            [
                "Cloud services",
                "الخدمات السحابية",
                "/services/hosting-vps/cloud"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-ssl-certificate-https",
        "en": [
            "install ssl certificate https website",
            "my website shows not secure warning",
            "what is ssl certificate explained",
            "renew ssl certificate expiry",
            "https padlock for online store"
        ],
        "ar": [
            "تركيب شهادة ssl للموقع",
            "الموقع بيظهر غير امن اعمل ايه",
            "يعني ايه شهادة ssl",
            "تجديد شهادة الامان للموقع",
            "قفل https للمتجر الالكتروني"
        ],
        "answerEn": "SSL is the certificate that enables HTTPS, the encrypted connection shown by the padlock in the browser, and it matters for trust and for any login or payment page. Share your domain and current hosting setup and the admin team will confirm whether a certificate is included, needs renewal or needs installing, and at what price.",
        "answerAr": "شهادة SSL هي التي تفعّل HTTPS، أي الاتصال المشفر الذي يظهر بقفل في المتصفح، وهي مهمة للثقة ولأي صفحة تسجيل دخول أو دفع. شارك نطاقك وإعداد الاستضافة الحالي وسيؤكد فريق الإدارة ما إذا كانت الشهادة مشمولة أو تحتاج تجديدا أو تركيبا، وبأي سعر.",
        "links": [
            [
                "Hosting and VPS",
                "الاستضافة والخوادم الافتراضية",
                "/services/hosting-vps"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-server-security-firewall",
        "en": [
            "secure my vps server firewall",
            "what is a firewall explained",
            "server hardening security updates",
            "protect website from hacking attacks",
            "firewall rules for my server"
        ],
        "ar": [
            "تامين السيرفر والفايروول ازاي",
            "يعني ايه جدار ناري firewall",
            "تحديثات امان وحماية الخادم",
            "حماية الموقع من الاختراق",
            "اعداد قواعد الفايروول للسيرفر"
        ],
        "answerEn": "A firewall filters network traffic to your server, allowing the ports your services need and blocking the rest. Security work can also include updates, access control and hardening, but the exact scope depends on your stack and risk. Book a free consultation and we will assess the server first, then confirm the agreed security scope in writing.",
        "answerAr": "الجدار الناري يرشح حركة الشبكة إلى خادمك، فيسمح بالمنافذ التي تحتاجها خدماتك ويحجب الباقي. وقد يشمل عمل الأمان أيضا التحديثات والتحكم في الوصول والتقوية، لكن النطاق الدقيق يعتمد على تقنياتك ومخاطرك. احجز استشارة مجانية وسنقيم الخادم أولا، ثم نؤكد نطاق الأمان المتفق عليه كتابة.",
        "links": [
            [
                "VPS hosting",
                "استضافة VPS",
                "/services/hosting-vps/vps"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-website-migration-to-nexit",
        "en": [
            "migrate my website to nexit hosting",
            "move website from old host",
            "website migration without downtime",
            "transfer wordpress site hosting",
            "migration service price quotation"
        ],
        "ar": [
            "انقل موقعي لاستضافتكم ازاي",
            "ترحيل الموقع من الاستضافة القديمة",
            "نقل الموقع من غير ما يوقف",
            "نقل موقع ووردبريس للاستضافة",
            "سعر خدمة ترحيل الموقع"
        ],
        "answerEn": "Migration starts with an assessment of your current site, files, database, domain and email, then a planned move and checks before the switch. Downtime and timing depend on the site and DNS, so we will not promise a fixed window before seeing it. Request a quotation with your current hosting details and the admin team will confirm the plan and price.",
        "answerAr": "يبدأ الترحيل بتقييم موقعك الحالي وملفاته وقاعدة بياناته ونطاقه وبريده، ثم نقل مخطط وفحوصات قبل التحويل. يعتمد التوقف والتوقيت على الموقع وDNS، لذلك لن نعد بنافذة ثابتة قبل رؤيته. اطلب عرض سعر مع بيانات استضافتك الحالية وسيؤكد فريق الإدارة الخطة والسعر.",
        "links": [
            [
                "Migration services",
                "خدمات الترحيل",
                "/services/hosting-vps/migration"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-email-migration-mailboxes",
        "en": [
            "migrate email mailboxes to new host",
            "move company email without losing messages",
            "email migration google workspace alternative",
            "transfer old emails to new server",
            "imap email migration service"
        ],
        "ar": [
            "انقل ايميلات الشركة من غير ما تضيع",
            "ترحيل صناديق البريد لاستضافة جديدة",
            "نقل الايميلات القديمة للسيرفر الجديد",
            "ترحيل بريد imap للموظفين",
            "تغيير مزود الايميل ونقل الرسايل"
        ],
        "answerEn": "Email migration needs the list of mailboxes, current provider and access details handled securely, plus a cutover plan so staff keep receiving mail. Send the domain and mailbox count to sales@nexitsolu.com and the admin team will confirm the method, what history can be moved and the price before any change.",
        "answerAr": "يحتاج ترحيل البريد إلى قائمة صناديق البريد والمزود الحالي وبيانات الوصول التي تعالج بأمان، إضافة إلى خطة تحويل حتى يستمر الموظفون في استقبال البريد. أرسل النطاق وعدد صناديق البريد إلى sales@nexitsolu.com وسيؤكد فريق الإدارة الطريقة وما يمكن نقله من السجل والسعر قبل أي تغيير.",
        "links": [
            [
                "Business email",
                "بريد الأعمال",
                "/services/hosting-vps/email"
            ],
            [
                "Migration services",
                "خدمات الترحيل",
                "/services/hosting-vps/migration"
            ]
        ]
    },
    {
        "id": "x-vps-vs-shared-hosting",
        "en": [
            "difference between vps and shared hosting",
            "what is vps hosting explained",
            "which hosting is right for my website",
            "shared hosting or vps for store",
            "cloud hosting vs vps difference"
        ],
        "ar": [
            "الفرق بين vps والاستضافة المشتركة",
            "يعني ايه استضافة vps",
            "اختار استضافة ايه لموقعي",
            "استضافة مشتركة ولا سيرفر للمتجر",
            "الفرق بين السحابة و vps"
        ],
        "answerEn": "Hosting is where your website files live on a server. Shared hosting shares resources with other sites, while a VPS gives you a dedicated virtual slice of a server with more control and more predictable resources. The right choice depends on traffic, software and budget, so tell us what you run and we will recommend honestly in a free consultation.",
        "answerAr": "الاستضافة هي مكان وجود ملفات موقعك على خادم. الاستضافة المشتركة تتقاسم الموارد مع مواقع أخرى، بينما يمنحك VPS جزءا افتراضيا مخصصا من خادم مع تحكم أكبر وموارد أكثر قابلية للتنبؤ. الاختيار الصحيح يعتمد على الزيارات والبرمجيات والميزانية، فأخبرنا بما تشغله وسنوصي بصدق في استشارة مجانية.",
        "links": [
            [
                "VPS hosting",
                "استضافة VPS",
                "/services/hosting-vps/vps"
            ],
            [
                "Hosting and VPS",
                "الاستضافة والخوادم الافتراضية",
                "/services/hosting-vps"
            ]
        ]
    },
    {
        "id": "x-vps-managed-included",
        "en": [
            "is vps management included in plan",
            "who manages server updates vps",
            "managed vps vs unmanaged vps",
            "server administration service included",
            "do you maintain my vps server"
        ],
        "ar": [
            "ادارة السيرفر مشمولة في الخطة ولا لا",
            "مين بيعمل تحديثات السيرفر",
            "الفرق بين vps مدار وغير مدار",
            "خدمة ادارة الخادم مشمولة",
            "انتو بتصينوا السيرفر بتاعي"
        ],
        "answerEn": "Whether server management, updates and monitoring are included depends on the exact plan you buy, so check your quotation or ask the admin team to confirm it in writing. If your plan is unmanaged and you want us to run the server for you, ask about Managed IT and we will scope it separately.",
        "answerAr": "ما إذا كانت إدارة الخادم والتحديثات والمراقبة مشمولة يعتمد على الخطة الدقيقة التي تشتريها، لذا راجع عرض السعر أو اطلب من فريق الإدارة تأكيد ذلك كتابة. وإذا كانت خطتك غير مدارة وتريد أن ندير الخادم لك، اسأل عن إدارة تقنية المعلومات وسنحدد نطاقها بشكل منفصل.",
        "links": [
            [
                "VPS hosting",
                "استضافة VPS",
                "/services/hosting-vps/vps"
            ],
            [
                "Managed IT",
                "إدارة تقنية المعلومات",
                "/services/managed-it"
            ]
        ]
    },
    {
        "id": "x-hosting-slow-performance",
        "en": [
            "my website is slow on hosting",
            "website loading speed performance problem",
            "server slow cpu memory usage high",
            "optimize hosting performance speed",
            "website goes down frequently hosting"
        ],
        "ar": [
            "الموقع بطيء على الاستضافة",
            "مشكلة سرعة تحميل الموقع",
            "السيرفر بطيء واستهلاك الموارد عالي",
            "تحسين اداء وسرعة الاستضافة",
            "الموقع بيقع كتير من الاستضافة"
        ],
        "answerEn": "Slowness can come from the plan size, the website code, the database or traffic spikes, and guessing usually wastes money. Send the domain and when the slowness happens, and we will check the likely cause first, then tell you honestly whether you need an upgrade, an optimisation fix, or both, with a quotation before work starts.",
        "answerAr": "قد يأتي البطء من حجم الخطة أو كود الموقع أو قاعدة البيانات أو ارتفاعات الزيارات، والتخمين عادة يهدر المال. أرسل النطاق ومتى يحدث البطء، وسنفحص السبب المحتمل أولا، ثم نخبرك بصدق ما إذا كنت تحتاج ترقية أو إصلاح تحسين أو كليهما، مع عرض سعر قبل بدء العمل.",
        "links": [
            [
                "Hosting and VPS",
                "الاستضافة والخوادم الافتراضية",
                "/services/hosting-vps"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-domain-dns-records",
        "en": [
            "change dns records for my domain",
            "point domain to new server ip",
            "add mx records for email dns",
            "dns settings a record cname",
            "domain not pointing to website"
        ],
        "ar": [
            "اغير سجلات dns للدومين ازاي",
            "توجيه الدومين لاي بي سيرفر جديد",
            "اضافة سجلات mx للايميل",
            "اعدادات dns و a record",
            "الدومين مش موجه للموقع"
        ],
        "answerEn": "DNS records tell the internet where your website and email live, for example A records for the site and MX records for mail. A wrong change can take the site or email offline, so send the exact records your provider gave you to the admin team and they will confirm the change and its expected effect before applying it.",
        "answerAr": "تخبر سجلات DNS الإنترنت بمكان موقعك وبريدك، مثل سجلات A للموقع وسجلات MX للبريد. والتغيير الخاطئ قد يوقف الموقع أو البريد، لذا أرسل السجلات الدقيقة التي أعطاك إياها مزودك إلى فريق الإدارة وسيؤكد التغيير وأثره المتوقع قبل تطبيقه.",
        "links": [
            [
                "Hosting and VPS",
                "الاستضافة والخوادم الافتراضية",
                "/services/hosting-vps"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-managed-it-sla-meaning",
        "en": [
            "what does sla mean in managed it",
            "service level agreement support terms",
            "sla response and resolution explained",
            "managed it sla contract details",
            "sla for it support service"
        ],
        "ar": [
            "يعني ايه sla في ادارة تقنية المعلومات",
            "اتفاقية مستوى الخدمة للدعم",
            "شرح sla والاستجابة والحل",
            "تفاصيل عقد sla للدعم الفني",
            "مستوى خدمة الدعم المتفق عليه"
        ],
        "answerEn": "An SLA, or service level agreement, is the written part of a support contract that defines things like covered services, support hours and how requests are prioritised. The exact terms depend on the agreement we sign with you, so ask the admin team to show you the SLA terms in your quotation before you commit.",
        "answerAr": "اتفاقية مستوى الخدمة SLA هي الجزء المكتوب من عقد الدعم الذي يحدد أمورا مثل الخدمات المشمولة وساعات الدعم وكيفية ترتيب أولويات الطلبات. تعتمد الشروط الدقيقة على الاتفاق الذي نوقعه معك، لذا اطلب من فريق الإدارة عرض شروط SLA في عرض السعر قبل الالتزام.",
        "links": [
            [
                "Managed IT",
                "إدارة تقنية المعلومات",
                "/services/managed-it"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-support-ticket-open",
        "en": [
            "how to open a support ticket",
            "report a technical problem ticket",
            "submit it support request",
            "track my support ticket status",
            "support ticket for managed it client"
        ],
        "ar": [
            "افتح تذكرة دعم ازاي",
            "ابلاغ عن مشكلة تقنية بتذكرة",
            "ارسال طلب دعم فني",
            "متابعة حالة تذكرة الدعم",
            "تذكرة دعم لعميل ادارة تقنية المعلومات"
        ],
        "answerEn": "Describe the problem, who is affected and when it started, and send it through the contact route or to info@nexitsolu.com, or call +20 103 162 0990 if work is stopped. The admin team will log the request and confirm the next step. If you already have a ticket reference, include it so we do not duplicate the case.",
        "answerAr": "صف المشكلة ومن المتأثر ومتى بدأت، وأرسلها عبر وسيلة التواصل أو إلى info@nexitsolu.com، أو اتصل على ‎+20 103 162 0990‎ إذا توقف العمل. سيسجل فريق الإدارة الطلب ويؤكد الخطوة التالية. وإذا كان لديك مرجع تذكرة بالفعل، اذكره حتى لا نكرر الحالة.",
        "links": [
            [
                "Managed IT",
                "إدارة تقنية المعلومات",
                "/services/managed-it"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-support-response-time",
        "en": [
            "how fast is support response time",
            "support response time guarantee",
            "how long to fix it problem",
            "urgent support response priority",
            "ticket resolution time managed it"
        ],
        "ar": [
            "سرعة الرد على الدعم قد ايه",
            "ضمان وقت استجابة الدعم",
            "اصلاح المشكلة بياخد وقت قد ايه",
            "اولوية الرد على الدعم العاجل",
            "وقت حل تذكرة الدعم"
        ],
        "answerEn": "We will not promise a response or resolution time here that is not written in your agreement. Response depends on your support plan, the priority of the issue and whether it needs a part or a third party. Ask the admin team to put the response terms for your plan in writing in the quotation or SLA.",
        "answerAr": "لن نعد هنا بوقت استجابة أو حل غير مكتوب في اتفاقك. تعتمد الاستجابة على خطة الدعم وأولوية المشكلة وما إذا كانت تحتاج قطعة غيار أو طرفا ثالثا. اطلب من فريق الإدارة وضع شروط الاستجابة لخطتك كتابة في عرض السعر أو اتفاقية مستوى الخدمة.",
        "links": [
            [
                "Managed IT",
                "إدارة تقنية المعلومات",
                "/services/managed-it"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-support-onsite-visit",
        "en": [
            "on site it support visit office",
            "engineer visit to our office cairo",
            "field support technician on site",
            "on site network and hardware support",
            "book an on site support visit"
        ],
        "ar": [
            "دعم فني في مقر الشركة",
            "زيارة مهندس لمكتبنا في القاهرة",
            "فني دعم ميداني في الموقع",
            "دعم شبكات واجهزة في المكان",
            "حجز زيارة دعم فني"
        ],
        "answerEn": "On-site support is arranged case by case depending on the problem, location and your agreement, because some issues are faster to fix remotely and others need hands on the hardware. Tell us the location in Egypt and what is failing, and the admin team will confirm whether a visit is needed, when it can be scheduled and what it costs.",
        "answerAr": "يتم ترتيب الدعم في الموقع حسب كل حالة اعتمادا على المشكلة والمكان واتفاقك، لأن بعض المشكلات أسرع في الإصلاح عن بعد وأخرى تحتاج التعامل المباشر مع الأجهزة. أخبرنا بالمكان في مصر وما الذي يتعطل، وسيؤكد فريق الإدارة ما إذا كانت الزيارة لازمة ومتى يمكن جدولتها وتكلفتها.",
        "links": [
            [
                "Managed IT",
                "إدارة تقنية المعلومات",
                "/services/managed-it"
            ],
            [
                "Hardware services",
                "خدمات الأجهزة",
                "/services/hardware"
            ]
        ]
    },
    {
        "id": "x-support-remote-how",
        "en": [
            "how does remote it support work",
            "remote desktop support session",
            "fix my computer remotely online",
            "remote support security permission",
            "remote troubleshooting for employees"
        ],
        "ar": [
            "الدعم عن بعد بيشتغل ازاي",
            "جلسة دعم بسطح مكتب بعيد",
            "تصليح الكمبيوتر عن بعد اونلاين",
            "امان واذن الدعم عن بعد",
            "حل مشاكل الموظفين عن بعد"
        ],
        "answerEn": "Remote support means an engineer connects to the affected device with your permission to diagnose and fix the issue while you can see the session. You stay in control of granting access, and you should only accept a session you requested through our official channels, +20 103 162 0990 or info@nexitsolu.com.",
        "answerAr": "الدعم عن بعد يعني أن مهندسا يتصل بالجهاز المتأثر بإذنك لتشخيص المشكلة وإصلاحها بينما يمكنك رؤية الجلسة. تظل متحكما في منح الوصول، ويجب أن تقبل فقط جلسة طلبتها عبر قنواتنا الرسمية، ‎+20 103 162 0990‎ أو info@nexitsolu.com.",
        "links": [
            [
                "Managed IT",
                "إدارة تقنية المعلومات",
                "/services/managed-it"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-managed-it-small-business",
        "en": [
            "managed it for small business included",
            "what is included in managed it service",
            "outsource it department small company",
            "managed it package for our office",
            "it management service monthly plan"
        ],
        "ar": [
            "ادارة تقنية المعلومات للشركات الصغيرة تشمل ايه",
            "اللي مشمول في خدمة الادارة المدارة",
            "اسناد قسم تقنية المعلومات لشركة صغيرة",
            "باقة ادارة تقنية معلومات لمكتبنا",
            "خدمة ادارة اي تي شهرية"
        ],
        "answerEn": "Managed IT means we look after your day to day technology, which can cover user support, devices, network, servers, email and backups depending on the agreed scope. There is no one fixed package for every office, so book a free consultation, tell us your team size and current setup, and we will scope a plan and quotation around it.",
        "answerAr": "إدارة تقنية المعلومات تعني أننا نهتم بتقنيتك اليومية، وقد تشمل دعم المستخدمين والأجهزة والشبكة والخوادم والبريد والنسخ الاحتياطي حسب النطاق المتفق عليه. لا توجد باقة ثابتة واحدة لكل مكتب، لذا احجز استشارة مجانية وأخبرنا بحجم فريقك وإعدادك الحالي، وسنحدد خطة وعرض سعر حول ذلك.",
        "links": [
            [
                "Managed IT",
                "إدارة تقنية المعلومات",
                "/services/managed-it"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-it-helpdesk-employees",
        "en": [
            "it helpdesk for our employees",
            "staff computer problems support desk",
            "employee it support service company",
            "helpdesk for office users problems",
            "new employee laptop and email setup"
        ],
        "ar": [
            "مكتب مساعدة تقنية لموظفينا",
            "دعم مشاكل كمبيوتر الموظفين",
            "خدمة دعم تقني لموظفي الشركة",
            "مساعدة مستخدمي المكتب في المشاكل",
            "تجهيز لابتوب وايميل لموظف جديد"
        ],
        "answerEn": "A helpdesk gives your staff one clear route for computer, email, printer and account problems instead of chasing whoever is nearby. What is covered, support hours and onboarding tasks like new joiner setup are defined in your agreement, so ask the admin team to list them in the quotation for your team size.",
        "answerAr": "يمنح مكتب المساعدة موظفيك طريقا واضحا واحدا لمشكلات الكمبيوتر والبريد والطابعة والحسابات بدلا من ملاحقة من هو قريب. ما يتم تغطيته وساعات الدعم ومهام التهيئة مثل إعداد الموظف الجديد تحدد في اتفاقك، لذا اطلب من فريق الإدارة إدراجها في عرض السعر حسب حجم فريقك.",
        "links": [
            [
                "Managed IT",
                "إدارة تقنية المعلومات",
                "/services/managed-it"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-managed-it-monitoring-maintenance",
        "en": [
            "proactive monitoring servers network",
            "preventive maintenance it systems",
            "monitor server health alerts",
            "regular it maintenance checks office",
            "patch management updates managed it"
        ],
        "ar": [
            "مراقبة استباقية للسيرفرات والشبكة",
            "صيانة وقائية لانظمة تقنية المعلومات",
            "تنبيهات صحة الخادم والمراقبة",
            "فحوصات صيانة دورية للمكتب",
            "ادارة التحديثات والتصحيحات"
        ],
        "answerEn": "Monitoring and preventive maintenance aim to catch failing disks, full storage, missed updates and network problems before they stop work. Which systems are monitored, how alerts are handled and how often checks run depend on your plan, so the admin team will define that scope in writing rather than leaving it assumed.",
        "answerAr": "تهدف المراقبة والصيانة الوقائية إلى اكتشاف الأقراص المتعطلة والتخزين الممتلئ والتحديثات الفائتة ومشكلات الشبكة قبل أن توقف العمل. تعتمد الأنظمة المراقبة وكيفية التعامل مع التنبيهات وعدد مرات الفحص على خطتك، لذا سيحدد فريق الإدارة هذا النطاق كتابة بدلا من تركه مفترضا.",
        "links": [
            [
                "Managed IT",
                "إدارة تقنية المعلومات",
                "/services/managed-it"
            ],
            [
                "IT accelerators",
                "مسرعات تقنية المعلومات",
                "/services/it-accelerators"
            ]
        ]
    },
    {
        "id": "x-support-emergency-hours",
        "en": [
            "emergency it support outside working hours",
            "server down urgent help now",
            "support on weekends and holidays",
            "after hours emergency support plan",
            "critical system failure urgent support"
        ],
        "ar": [
            "دعم طارئ بره مواعيد العمل",
            "السيرفر واقع وعايز مساعدة عاجلة",
            "دعم في الاجازات والويك اند",
            "خطة دعم طوارئ بعد الشغل",
            "عطل نظام حرج ودعم عاجل"
        ],
        "answerEn": "If a critical system is down now, call +20 103 162 0990 and explain the impact so the admin team can triage it. Whether after hours and holiday cover is included depends on your support agreement, so if your business cannot wait until the next working day, ask us to write emergency cover into your plan explicitly.",
        "answerAr": "إذا كان نظام حرج متوقفا الآن، اتصل على ‎+20 103 162 0990‎ واشرح الأثر حتى يستطيع فريق الإدارة فرز الحالة. ما إذا كانت تغطية ما بعد ساعات العمل والعطلات مشمولة يعتمد على اتفاق الدعم، فإذا كانت شركتك لا تستطيع الانتظار لليوم التالي، اطلب منا كتابة تغطية الطوارئ في خطتك صراحة.",
        "links": [
            [
                "Managed IT",
                "إدارة تقنية المعلومات",
                "/services/managed-it"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-managed-it-assessment-quotation",
        "en": [
            "managed it assessment before quotation",
            "audit our it infrastructure first",
            "it assessment free consultation office",
            "how to start managed it contract",
            "managed it pricing depends on what"
        ],
        "ar": [
            "تقييم تقنية المعلومات قبل عرض السعر",
            "فحص البنية التحتية عندنا الاول",
            "استشارة مجانية لتقييم مكتبنا",
            "ابدأ عقد ادارة تقنية معلومات ازاي",
            "سعر الادارة المدارة بيعتمد على ايه"
        ],
        "answerEn": "We start with Discovery: your users, devices, network, servers, software and current pain points. Then we propose the scope and a quotation, because managed IT pricing depends on team size, sites and what you want covered. The first consultation is free, and you are not committed by asking for the assessment.",
        "answerAr": "نبدأ بالاكتشاف: المستخدمون والأجهزة والشبكة والخوادم والبرمجيات ونقاط الألم الحالية. ثم نقترح النطاق وعرض سعر، لأن سعر إدارة تقنية المعلومات يعتمد على حجم الفريق والمواقع وما تريد تغطيته. الاستشارة الأولى مجانية، ولست ملتزما بطلب التقييم.",
        "links": [
            [
                "Managed IT",
                "إدارة تقنية المعلومات",
                "/services/managed-it"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-software-erp-system",
        "en": [
            "erp system for my company operations",
            "custom erp inventory accounting hr",
            "erp software egypt business",
            "replace spreadsheets with erp system",
            "erp implementation quotation process"
        ],
        "ar": [
            "نظام erp لعمليات شركتي",
            "erp مخصص مخزون وحسابات وموارد بشرية",
            "برنامج erp لشركة في مصر",
            "استبدال الاكسيل بنظام erp",
            "عرض سعر تنفيذ نظام erp"
        ],
        "answerEn": "An ERP connects core operations such as inventory, sales, purchasing, accounting and HR in one system instead of scattered spreadsheets. We follow Discovery, Strategy, Execution and Deployment, starting with how your company actually works today. Book a free consultation and we will map the modules you need before quoting, rather than selling you modules you will not use.",
        "answerAr": "يربط نظام ERP العمليات الأساسية مثل المخزون والمبيعات والمشتريات والحسابات والموارد البشرية في نظام واحد بدلا من جداول مبعثرة. نتبع الاكتشاف والاستراتيجية والتنفيذ والنشر، بدءا من كيفية عمل شركتك فعليا اليوم. احجز استشارة مجانية وسنحدد الوحدات التي تحتاجها قبل التسعير، بدلا من بيعك وحدات لن تستخدمها.",
        "links": [
            [
                "ERP systems",
                "أنظمة ERP",
                "/services/software/erp"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-software-crm-system",
        "en": [
            "crm system for sales team leads",
            "customer relationship management software",
            "track leads and follow ups crm",
            "crm for whatsapp and sales pipeline",
            "custom crm quotation egypt"
        ],
        "ar": [
            "نظام crm لفريق المبيعات والعملاء المحتملين",
            "برنامج ادارة علاقات العملاء",
            "متابعة العملاء المحتملين والمتابعات",
            "crm لخط مبيعات وواتساب",
            "عرض سعر crm مخصص في مصر"
        ],
        "answerEn": "A CRM keeps leads, customers, follow ups and your sales pipeline in one place so opportunities do not get lost in chats and notebooks. Tell us how your team sells today and which channels matter, and we will propose the right scope, whether that is configuring a system or building custom software, with a quotation before work starts.",
        "answerAr": "يحفظ نظام CRM العملاء المحتملين والعملاء والمتابعات وخط المبيعات في مكان واحد حتى لا تضيع الفرص في المحادثات والدفاتر. أخبرنا كيف يبيع فريقك اليوم والقنوات المهمة، وسنقترح النطاق الصحيح، سواء كان إعداد نظام أو بناء برمجيات مخصصة، مع عرض سعر قبل بدء العمل.",
        "links": [
            [
                "CRM systems",
                "أنظمة CRM",
                "/services/software/crm"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-software-pos-system",
        "en": [
            "pos point of sale system retail",
            "pos software for shop cashier",
            "point of sale inventory and invoices",
            "pos system branches egypt store",
            "pos hardware and software together"
        ],
        "ar": [
            "نظام نقاط بيع pos للمحل",
            "برنامج كاشير ونقاط بيع",
            "نقاط بيع مخزون وفواتير",
            "نظام pos لفروع في مصر",
            "اجهزة وبرنامج نقاط بيع مع بعض"
        ],
        "answerEn": "A POS system handles checkout, products, stock and invoices at the till. The right setup depends on your branches, product count, payment methods and whether you need POS hardware as well as software. Share how your shop or branches operate and we will scope the system and quotation, including what happens if the internet drops, before you commit.",
        "answerAr": "يتعامل نظام نقاط البيع مع الدفع والمنتجات والمخزون والفواتير عند الكاشير. يعتمد الإعداد الصحيح على فروعك وعدد المنتجات وطرق الدفع وما إذا كنت تحتاج أجهزة نقاط بيع إضافة إلى البرمجيات. شارك كيفية عمل محلك أو فروعك وسنحدد نطاق النظام وعرض السعر، بما في ذلك ما يحدث إذا انقطع الإنترنت، قبل أن تلتزم.",
        "links": [
            [
                "Software services",
                "خدمات البرمجيات",
                "/services/software"
            ],
            [
                "Hardware services",
                "خدمات الأجهزة",
                "/services/hardware"
            ]
        ]
    },
    {
        "id": "x-software-mobile-app",
        "en": [
            "build mobile app ios and android",
            "mobile application for my business",
            "app development cost quotation",
            "customer app ordering booking",
            "publish app on app stores process"
        ],
        "ar": [
            "عايز اعمل تطبيق موبايل ios واندرويد",
            "تطبيق جوال لشركتي",
            "تكلفة تطوير تطبيق وعرض سعر",
            "تطبيق عملاء للطلب والحجز",
            "نشر التطبيق على المتاجر ازاي"
        ],
        "answerEn": "We build mobile applications around a defined scope: who uses the app, what they must be able to do, and what backend and admin panel sit behind it. Cost and timeline depend on that scope, so we start with a free consultation and Discovery, then give a quotation. Store publishing requirements will be explained as part of the plan, not assumed.",
        "answerAr": "نبني تطبيقات الجوال حول نطاق محدد: من يستخدم التطبيق وما يجب أن يستطيع فعله وما الخلفية ولوحة الإدارة خلفه. تعتمد التكلفة والمدة على هذا النطاق، لذا نبدأ باستشارة مجانية واكتشاف، ثم نقدم عرض سعر. وستشرح متطلبات النشر على المتاجر كجزء من الخطة، لا كافتراض.",
        "links": [
            [
                "Custom software",
                "البرمجيات المخصصة",
                "/services/software/custom"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-software-web-application",
        "en": [
            "custom web application development",
            "web system for internal operations",
            "online portal for customers staff",
            "dashboard web app for company",
            "build web platform quotation"
        ],
        "ar": [
            "تطوير تطبيق ويب مخصص",
            "نظام ويب للعمليات الداخلية",
            "بوابة اونلاين للعملاء والموظفين",
            "لوحة تحكم ويب للشركة",
            "عرض سعر بناء منصة ويب"
        ],
        "answerEn": "A custom web application is software your team or customers use in the browser, such as an internal operations system, a customer portal or a management dashboard. We define users, roles, data and reports in Discovery first, then quote the build in phases so you can see exactly what is included before Execution begins.",
        "answerAr": "تطبيق الويب المخصص هو برمجيات يستخدمها فريقك أو عملاؤك في المتصفح، مثل نظام عمليات داخلي أو بوابة عملاء أو لوحة إدارة. نحدد المستخدمين والأدوار والبيانات والتقارير في الاكتشاف أولا، ثم نسعر البناء على مراحل حتى ترى بالضبط ما هو مشمول قبل بدء التنفيذ.",
        "links": [
            [
                "Custom software",
                "البرمجيات المخصصة",
                "/services/software/custom"
            ],
            [
                "Software services",
                "خدمات البرمجيات",
                "/services/software"
            ]
        ]
    },
    {
        "id": "x-software-ecommerce-store",
        "en": [
            "build ecommerce online store website",
            "online shop with payment and delivery",
            "ecommerce website egypt egp payments",
            "sell products online store setup",
            "online store inventory orders system"
        ],
        "ar": [
            "انشاء متجر الكتروني لبيع المنتجات",
            "محل اونلاين دفع وتوصيل",
            "موقع تجارة الكترونية في مصر بالجنيه",
            "بيع منتجاتي اونلاين واعداد متجر",
            "نظام مخزون وطلبات للمتجر الالكتروني"
        ],
        "answerEn": "An ecommerce build covers your catalogue, product pages, cart, checkout, orders and the admin side you run it from. Payment and delivery options depend on the providers you choose and their approval, so we will confirm what can be integrated for your business in Egypt during Discovery, then quote the full scope before building.",
        "answerAr": "يشمل بناء التجارة الإلكترونية الكتالوج وصفحات المنتجات والسلة والدفع والطلبات وجانب الإدارة الذي تدير منه. تعتمد خيارات الدفع والتوصيل على المزودين الذين تختارهم وموافقتهم، لذا سنؤكد ما يمكن دمجه لشركتك في مصر أثناء الاكتشاف، ثم نسعر النطاق الكامل قبل البناء.",
        "links": [
            [
                "Software services",
                "خدمات البرمجيات",
                "/services/software"
            ],
            [
                "Payment gateways",
                "بوابات الدفع",
                "/tools/payment-gateways"
            ]
        ]
    },
    {
        "id": "x-software-api-integration",
        "en": [
            "what is api integration explained",
            "integrate payment gateway api website",
            "connect shipping company api orders",
            "api integration between two systems",
            "third party api integration service"
        ],
        "ar": [
            "يعني ايه تكامل api",
            "ربط بوابة دفع api بالموقع",
            "ربط شركة شحن api بالطلبات",
            "تكامل api بين نظامين",
            "خدمة ربط انظمة خارجية api"
        ],
        "answerEn": "An API is a defined way for two systems to exchange data, for example your store sending an order to a shipping company or receiving a payment result. Integration depends on the other provider offering an API and giving you access, so share the provider name and what data must move, and we will confirm feasibility and quote it.",
        "answerAr": "واجهة API هي طريقة محددة لتبادل البيانات بين نظامين، مثل إرسال متجرك طلبا إلى شركة شحن أو استقبال نتيجة دفع. يعتمد التكامل على تقديم المزود الآخر API ومنحك الوصول، لذا شارك اسم المزود والبيانات التي يجب أن تنتقل، وسنؤكد الجدوى ونسعرها.",
        "links": [
            [
                "API integrations",
                "تكاملات API",
                "/tools/api-integrations"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-software-integrate-existing",
        "en": [
            "integrate existing systems together data",
            "connect accounting with inventory system",
            "sync data between old and new system",
            "integration with our current software",
            "avoid double entry between systems"
        ],
        "ar": [
            "ربط الانظمة الحالية ببعضها والبيانات",
            "ربط الحسابات بنظام المخزون",
            "مزامنة البيانات بين نظام قديم وجديد",
            "تكامل مع البرنامج الحالي عندنا",
            "منع الادخال المكرر بين الانظمة"
        ],
        "answerEn": "Before promising an integration, we check what each system exposes: an API, an export, a database or nothing usable. Send the names of the systems and the data you currently retype by hand, and we will tell you honestly what can be automated, what needs a workaround, and quote the work in writing.",
        "answerAr": "قبل الوعد بتكامل، نفحص ما يعرضه كل نظام: API أو تصدير أو قاعدة بيانات أو لا شيء قابلا للاستخدام. أرسل أسماء الأنظمة والبيانات التي تعيد كتابتها يدويا حاليا، وسنخبرك بصدق بما يمكن أتمتته وما يحتاج حلا بديلا، ونسعر العمل كتابة.",
        "links": [
            [
                "API integrations",
                "تكاملات API",
                "/tools/api-integrations"
            ],
            [
                "Software services",
                "خدمات البرمجيات",
                "/services/software"
            ]
        ]
    },
    {
        "id": "x-software-maintenance-updates",
        "en": [
            "software maintenance and updates service",
            "maintain my existing application bugs",
            "fix bugs in our current system",
            "software support contract after launch",
            "update old application features"
        ],
        "ar": [
            "خدمة صيانة وتحديثات البرمجيات",
            "صيانة التطبيق الحالي واصلاح الاخطاء",
            "اصلاح مشاكل في نظامنا الحالي",
            "عقد دعم برمجيات بعد الاطلاق",
            "تحديث تطبيق قديم واضافة مزايا"
        ],
        "answerEn": "Software maintenance can cover bug fixes, small changes, updates and monitoring after launch, but the scope must be agreed rather than assumed. If another team built your system, we first review the code and access you legally hold, then tell you honestly whether we can maintain it and what that would cost.",
        "answerAr": "قد تشمل صيانة البرمجيات إصلاح الأخطاء والتغييرات الصغيرة والتحديثات والمراقبة بعد الإطلاق، لكن يجب الاتفاق على النطاق لا افتراضه. وإذا بنى فريق آخر نظامك، نراجع أولا الكود والوصول الذي تملكه قانونا، ثم نخبرك بصدق ما إذا كنا نستطيع صيانته وتكلفته.",
        "links": [
            [
                "Software services",
                "خدمات البرمجيات",
                "/services/software"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-software-legacy-modernize",
        "en": [
            "modernize old legacy system software",
            "replace outdated internal system",
            "rebuild old application new technology",
            "migrate data from legacy software",
            "old system slow and unsupported upgrade"
        ],
        "ar": [
            "تحديث نظام قديم legacy",
            "استبدال نظام داخلي قديم",
            "اعادة بناء تطبيق قديم بتقنية جديدة",
            "ترحيل بيانات من برنامج قديم",
            "نظام قديم بطيء ومن غير دعم"
        ],
        "answerEn": "Modernising a legacy system starts with understanding what it does today, what data must survive and what your team cannot lose during the change. Sometimes the honest answer is a phased rebuild, sometimes a targeted fix. Book a free consultation and we will assess first, then propose the safest route and quotation.",
        "answerAr": "يبدأ تحديث نظام قديم بفهم ما يفعله اليوم والبيانات التي يجب أن تبقى وما لا يستطيع فريقك فقدانه أثناء التغيير. أحيانا تكون الإجابة الصادقة إعادة بناء على مراحل، وأحيانا إصلاحا محددا. احجز استشارة مجانية وسنقيم أولا، ثم نقترح الطريق الأكثر أمانا وعرض السعر.",
        "links": [
            [
                "Custom software",
                "البرمجيات المخصصة",
                "/services/software/custom"
            ],
            [
                "IT accelerators",
                "مسرعات تقنية المعلومات",
                "/services/it-accelerators"
            ]
        ]
    },
    {
        "id": "x-software-inventory-system",
        "en": [
            "inventory management system warehouse stock",
            "track stock branches warehouse software",
            "barcode inventory system products",
            "stock alerts low inventory system",
            "inventory and purchasing software"
        ],
        "ar": [
            "نظام ادارة مخزون ومستودعات",
            "متابعة مخزون الفروع والمخزن",
            "نظام مخزون بالباركود للمنتجات",
            "تنبيهات نقص المخزون",
            "برنامج مخزون ومشتريات"
        ],
        "answerEn": "An inventory system tracks products, quantities, warehouses or branches, movements and low stock alerts, and can connect to sales and purchasing. Tell us how stock moves today, whether you use barcodes and how many locations you run, and we will scope the system around your real process instead of forcing a generic one.",
        "answerAr": "يتتبع نظام المخزون المنتجات والكميات والمستودعات أو الفروع والحركات وتنبيهات نقص المخزون، ويمكن ربطه بالمبيعات والمشتريات. أخبرنا كيف يتحرك المخزون اليوم وما إذا كنت تستخدم الباركود وعدد المواقع التي تديرها، وسنحدد نطاق النظام حول عمليتك الحقيقية بدلا من فرض نظام عام.",
        "links": [
            [
                "ERP systems",
                "أنظمة ERP",
                "/services/software/erp"
            ],
            [
                "Software services",
                "خدمات البرمجيات",
                "/services/software"
            ]
        ]
    },
    {
        "id": "x-software-cost-quotation",
        "en": [
            "how much does custom software cost",
            "software development price estimate",
            "why software quotation needs discovery",
            "app development cost depends on features",
            "get software quotation pdf"
        ],
        "ar": [
            "تكلفة برنامج مخصص كام",
            "تقدير سعر تطوير برمجيات",
            "ليه عرض سعر البرمجيات محتاج اكتشاف",
            "تكلفة التطبيق بتعتمد على المزايا",
            "الحصول على عرض سعر برمجيات pdf"
        ],
        "answerEn": "Custom software has no honest fixed price before the scope is known, because users, features, integrations and data all change the work. The first consultation is free, we run Discovery to define the scope, then you receive a written quotation (available as a PDF) so you can decide with the full picture and no obligation.",
        "answerAr": "لا يوجد سعر ثابت صادق للبرمجيات المخصصة قبل معرفة النطاق، لأن المستخدمين والمزايا والتكاملات والبيانات كلها تغير العمل. الاستشارة الأولى مجانية، ونجري الاكتشاف لتحديد النطاق، ثم تستلم عرض سعر مكتوبا (متاحا بصيغة PDF) لتقرر بالصورة الكاملة ودون التزام.",
        "links": [
            [
                "Custom software",
                "البرمجيات المخصصة",
                "/services/software/custom"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-digital-seo-service",
        "en": [
            "seo service rank website google",
            "improve google ranking search results",
            "seo for egypt business website",
            "keyword research seo audit website",
            "seo results guarantee first page"
        ],
        "ar": [
            "خدمة seo لتصدر جوجل",
            "تحسين ترتيب الموقع في البحث",
            "سيو لشركة في مصر",
            "بحث كلمات مفتاحية وفحص seo",
            "ضمان نتائج seo الصفحة الاولى"
        ],
        "answerEn": "SEO work improves how search engines understand and rank your site, through technical fixes, content and relevance to what customers search for. No honest provider can guarantee a first page position, because rankings are controlled by the search engine and competitors. We will audit your site, explain the realistic opportunities and quote the agreed work.",
        "answerAr": "يحسن عمل SEO كيفية فهم محركات البحث لموقعك وترتيبه، عبر إصلاحات تقنية ومحتوى وملاءمة لما يبحث عنه العملاء. لا يستطيع أي مزود صادق ضمان موقع في الصفحة الأولى، لأن الترتيب تتحكم فيه محركات البحث والمنافسون. سنفحص موقعك ونشرح الفرص الواقعية ونسعر العمل المتفق عليه.",
        "links": [
            [
                "Digital marketing",
                "التسويق الرقمي",
                "/services/digital/marketing"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-digital-social-media",
        "en": [
            "social media management for company",
            "manage facebook instagram pages business",
            "social media content calendar posts",
            "social media marketing egypt brand",
            "reply to comments messages social"
        ],
        "ar": [
            "ادارة سوشيال ميديا للشركة",
            "ادارة صفحات فيسبوك وانستجرام",
            "تقويم محتوى ومنشورات سوشيال",
            "تسويق سوشيال ميديا لبراند في مصر",
            "الرد على تعليقات ورسايل السوشيال"
        ],
        "answerEn": "Social media management can cover content planning, design, posting and reporting for your business pages, with community replies included only if agreed in scope. Tell us your platforms, posting frequency and who approves content, and we will propose a monthly scope and quotation that matches your team.",
        "answerAr": "قد تشمل إدارة وسائل التواصل تخطيط المحتوى والتصميم والنشر والتقارير لصفحات شركتك، مع الرد على المجتمع فقط إذا اتفق على ذلك في النطاق. أخبرنا بمنصاتك وعدد مرات النشر ومن يعتمد المحتوى، وسنقترح نطاقا شهريا وعرض سعر يناسب فريقك.",
        "links": [
            [
                "Social media",
                "وسائل التواصل الاجتماعي",
                "/services/digital/social-media"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-digital-branding-identity",
        "en": [
            "branding logo and visual identity",
            "design company logo identity egypt",
            "brand identity guidelines colors fonts",
            "rebranding existing company logo",
            "logo design source files delivery"
        ],
        "ar": [
            "هوية بصرية ولوجو للشركة",
            "تصميم شعار وهوية في مصر",
            "دليل هوية الوان وخطوط",
            "اعادة تصميم هوية شركة قائمة",
            "تسليم ملفات اللوجو المصدرية"
        ],
        "answerEn": "Branding work defines your logo, colours, typography and how they are used consistently across your materials. The deliverables and source files included must be listed in the quotation before work starts, so tell us what you need the identity for and ask the admin team to confirm exactly what you will receive.",
        "answerAr": "يحدد عمل الهوية شعارك وألوانك وخطوطك وكيفية استخدامها باتساق عبر موادك. يجب إدراج المخرجات والملفات المصدرية المشمولة في عرض السعر قبل بدء العمل، لذا أخبرنا بما تحتاج الهوية له واطلب من فريق الإدارة تأكيد ما ستستلمه بالضبط.",
        "links": [
            [
                "Design services",
                "خدمات التصميم",
                "/services/digital/design"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-digital-video-production",
        "en": [
            "marketing video production company",
            "promotional video for our product",
            "motion graphics video social media",
            "company profile video production",
            "video shooting editing service egypt"
        ],
        "ar": [
            "انتاج فيديو تسويقي للشركة",
            "فيديو ترويجي لمنتجنا",
            "موشن جرافيك فيديو سوشيال ميديا",
            "انتاج فيديو تعريفي للشركة",
            "تصوير ومونتاج فيديو في مصر"
        ],
        "answerEn": "Video scope can range from motion graphics to filmed company or product content, and price depends on script, shooting, locations, presenters and editing. Share the purpose, where the video will be published and any reference style you like, and we will scope it honestly and quote it before production.",
        "answerAr": "قد يتراوح نطاق الفيديو من الموشن جرافيك إلى محتوى مصور للشركة أو المنتج، ويعتمد السعر على النص والتصوير والمواقع والمقدمين والمونتاج. شارك الهدف ومكان نشر الفيديو وأي أسلوب مرجعي يعجبك، وسنحدد نطاقه بصدق ونسعره قبل الإنتاج.",
        "links": [
            [
                "Video services",
                "خدمات الفيديو",
                "/services/digital/video"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-digital-marketing-plan-ads",
        "en": [
            "digital marketing plan paid ads",
            "run google and meta ads campaign",
            "advertising budget management service",
            "lead generation marketing campaign",
            "marketing plan for new business egypt"
        ],
        "ar": [
            "خطة تسويق رقمي واعلانات مدفوعة",
            "تشغيل حملات جوجل وميتا",
            "ادارة ميزانية الاعلانات",
            "حملة تسويق لجلب عملاء محتملين",
            "خطة تسويق لشركة جديدة في مصر"
        ],
        "answerEn": "A marketing plan starts with your offer, audience and budget, then chooses channels such as search or social ads based on where your customers actually are. Ad spend itself is separate from management work and results cannot be guaranteed. Book a free consultation and we will propose a plan and quotation with the budget split made clear.",
        "answerAr": "تبدأ خطة التسويق بعرضك وجمهورك وميزانيتك، ثم تختار قنوات مثل إعلانات البحث أو التواصل بناء على مكان عملائك فعليا. الإنفاق الإعلاني نفسه منفصل عن عمل الإدارة ولا يمكن ضمان النتائج. احجز استشارة مجانية وسنقترح خطة وعرض سعر مع توضيح تقسيم الميزانية.",
        "links": [
            [
                "Digital marketing",
                "التسويق الرقمي",
                "/services/digital/marketing"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-digital-content-ar-en",
        "en": [
            "content writing arabic and english",
            "website content writing company",
            "bilingual content marketing arabic english",
            "write product descriptions store content",
            "blog articles content for seo"
        ],
        "ar": [
            "كتابة محتوى عربي وانجليزي",
            "كتابة محتوى موقع شركة",
            "محتوى تسويقي ثنائي اللغة عربي انجليزي",
            "كتابة وصف منتجات المتجر",
            "مقالات مدونة ومحتوى سيو"
        ],
        "answerEn": "We can plan and write business content in Arabic and English, such as website pages, product descriptions and articles, based on real information about your company rather than invented claims. Tell us the pages or topics, target audience and tone, and we will quote the content scope and revision process in writing.",
        "answerAr": "يمكننا تخطيط وكتابة محتوى أعمال بالعربية والإنجليزية، مثل صفحات الموقع ووصف المنتجات والمقالات، بناء على معلومات حقيقية عن شركتك بدلا من ادعاءات مخترعة. أخبرنا بالصفحات أو الموضوعات والجمهور المستهدف والنبرة، وسنسعر نطاق المحتوى وعملية المراجعة كتابة.",
        "links": [
            [
                "Digital services",
                "الخدمات الرقمية",
                "/services/digital"
            ],
            [
                "Digital marketing",
                "التسويق الرقمي",
                "/services/digital/marketing"
            ]
        ]
    },
    {
        "id": "x-digital-landing-page-campaign",
        "en": [
            "landing page for marketing campaign",
            "campaign page design lead form",
            "website redesign improve conversions",
            "landing page arabic english rtl",
            "product launch page design"
        ],
        "ar": [
            "صفحة هبوط لحملة تسويقية",
            "تصميم صفحة حملة ونموذج عملاء",
            "اعادة تصميم موقع لتحسين التحويل",
            "صفحة هبوط عربي انجليزي",
            "تصميم صفحة اطلاق منتج"
        ],
        "answerEn": "A landing page focuses one campaign offer on one clear action, such as a quotation request or a call, instead of sending ad traffic to a general homepage. Share the offer, audience and language needs, including Arabic RTL if required, and we will scope the design, copy and tracking setup in a quotation.",
        "answerAr": "تركز صفحة الهبوط عرض حملة واحدا على إجراء واضح واحد، مثل طلب عرض سعر أو مكالمة، بدلا من إرسال زيارات الإعلان إلى صفحة رئيسية عامة. شارك العرض والجمهور واحتياجات اللغة، بما في ذلك العربية من اليمين لليسار إذا لزم، وسنحدد نطاق التصميم والنص وإعداد التتبع في عرض سعر.",
        "links": [
            [
                "Design services",
                "خدمات التصميم",
                "/services/digital/design"
            ],
            [
                "Digital services",
                "الخدمات الرقمية",
                "/services/digital"
            ]
        ]
    },
    {
        "id": "x-digital-marketing-reports",
        "en": [
            "marketing reports analytics results",
            "how to measure campaign performance",
            "monthly marketing report leads sales",
            "google analytics setup tracking website",
            "marketing kpi dashboard reporting"
        ],
        "ar": [
            "تقارير تسويق وتحليلات النتائج",
            "قياس اداء الحملة التسويقية ازاي",
            "تقرير تسويق شهري عملاء ومبيعات",
            "اعداد جوجل اناليتكس وتتبع الموقع",
            "لوحة مؤشرات اداء التسويق"
        ],
        "answerEn": "Reporting should show what was spent, what it produced and what we recommend next, using tracking set up before the campaign runs. Which metrics and report frequency you receive depend on the agreed scope, so ask the admin team to define the reporting deliverables in your quotation rather than assuming a dashboard is included.",
        "answerAr": "يجب أن تظهر التقارير ما تم إنفاقه وما أنتجه وما نوصي به بعد ذلك، باستخدام تتبع يعد قبل تشغيل الحملة. تعتمد المقاييس وعدد مرات التقارير التي تستلمها على النطاق المتفق عليه، لذا اطلب من فريق الإدارة تحديد مخرجات التقارير في عرض السعر بدلا من افتراض شمول لوحة مؤشرات.",
        "links": [
            [
                "Digital marketing",
                "التسويق الرقمي",
                "/services/digital/marketing"
            ],
            [
                "IT accelerators",
                "مسرعات تقنية المعلومات",
                "/services/it-accelerators"
            ]
        ]
    },
    {
        "id": "x-hardware-buy-store-payment",
        "en": [
            "buy laptops computers from store egp",
            "hardware store cash on delivery",
            "pay e wallet instapay store order",
            "buy office computers egypt store",
            "store product price and availability"
        ],
        "ar": [
            "شراء لابتوب وكمبيوتر من المتجر بالجنيه",
            "الدفع عند الاستلام في المتجر",
            "الدفع محفظة الكترونية وانستاباي",
            "شراء اجهزة مكتب في مصر من المتجر",
            "سعر وتوفر منتج في المتجر"
        ],
        "answerEn": "Our store sells hardware in EGP, with payment by cash on delivery, e-wallet or InstaPay. Prices and availability are shown on the product page and can change, so check the live listing before ordering, or call +20 103 162 0990 if you need help choosing equipment for your office.",
        "answerAr": "يبيع متجرنا الأجهزة بالجنيه المصري، مع الدفع عند الاستلام أو المحفظة الإلكترونية أو إنستاباي. تظهر الأسعار والتوفر في صفحة المنتج وقد تتغير، لذا تحقق من القائمة الحية قبل الطلب، أو اتصل على ‎+20 103 162 0990‎ إذا كنت تحتاج مساعدة في اختيار معدات لمكتبك.",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ],
            [
                "Hardware services",
                "خدمات الأجهزة",
                "/services/hardware"
            ]
        ]
    },
    {
        "id": "x-network-office-setup",
        "en": [
            "office network setup cabling wifi",
            "install network switches routers office",
            "wifi coverage problem office network",
            "structured cabling network points",
            "network design new office egypt"
        ],
        "ar": [
            "تجهيز شبكة مكتب كابلات وواي فاي",
            "تركيب سويتشات وراوترات للمكتب",
            "مشكلة تغطية واي فاي في المكتب",
            "كابلات شبكة منظمة ونقاط شبكة",
            "تصميم شبكة مكتب جديد في مصر"
        ],
        "answerEn": "Office network work starts with a site survey: users, rooms, cabling, switches, Wi-Fi coverage and internet line. That prevents buying equipment that does not fit the space. Tell us the location and team size, and we will arrange an assessment, then quote hardware and installation separately and clearly.",
        "answerAr": "يبدأ عمل شبكة المكتب بمعاينة الموقع: المستخدمون والغرف والكابلات والمبدلات وتغطية الواي فاي وخط الإنترنت. هذا يمنع شراء معدات لا تناسب المساحة. أخبرنا بالمكان وحجم الفريق، وسنرتب تقييما، ثم نسعر الأجهزة والتركيب بشكل منفصل وواضح.",
        "links": [
            [
                "Network services",
                "خدمات الشبكات",
                "/services/hardware/networks"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-cctv-camera-installation",
        "en": [
            "cctv camera installation office shop",
            "security cameras system recording",
            "cctv cameras remote viewing mobile",
            "install surveillance cameras egypt",
            "cctv storage recorder hard disk"
        ],
        "ar": [
            "تركيب كاميرات مراقبة مكتب ومحل",
            "نظام كاميرات امان وتسجيل",
            "مشاهدة الكاميرات من الموبايل عن بعد",
            "تركيب كاميرات مراقبة في مصر",
            "مساحة تسجيل كاميرات المراقبة"
        ],
        "answerEn": "A CCTV setup depends on the areas to cover, camera count, recording retention, cabling and whether you need remote viewing on mobile. We assess the site first, then quote cameras, recorder, storage and installation as clear line items. Tell us the site type and location in Egypt to start.",
        "answerAr": "يعتمد إعداد كاميرات المراقبة على المناطق المطلوب تغطيتها وعدد الكاميرات ومدة الاحتفاظ بالتسجيل والكابلات وما إذا كنت تحتاج مشاهدة عن بعد على الجوال. نقيم الموقع أولا، ثم نسعر الكاميرات والمسجل والتخزين والتركيب كبنود واضحة. أخبرنا بنوع الموقع ومكانه في مصر للبدء.",
        "links": [
            [
                "CCTV systems",
                "أنظمة كاميرات المراقبة",
                "/services/hardware/cctv"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-hardware-server-supply",
        "en": [
            "buy server hardware for company",
            "supply and install office server",
            "server specifications for our workload",
            "rack server storage backup hardware",
            "server hardware quotation egypt"
        ],
        "ar": [
            "شراء سيرفر لشركتي",
            "توريد وتركيب خادم مكتب",
            "مواصفات سيرفر لشغلنا",
            "سيرفر راك وتخزين ونسخ احتياطي",
            "عرض سعر اجهزة خادم في مصر"
        ],
        "answerEn": "Server hardware should be sized from the workload: users, applications, storage growth and backup needs, not from a generic specification. Share what the server must run and we will recommend options, then quote supply and installation in writing. If a cloud or VPS option fits better, we will say so honestly.",
        "answerAr": "يجب تحديد حجم أجهزة الخادم من عبء العمل: المستخدمون والتطبيقات ونمو التخزين واحتياجات النسخ الاحتياطي، لا من مواصفة عامة. شارك ما يجب أن يشغله الخادم وسنوصي بالخيارات، ثم نسعر التوريد والتركيب كتابة. وإذا كان خيار سحابي أو VPS أنسب، سنقول ذلك بصدق.",
        "links": [
            [
                "Server hardware",
                "خوادم وأجهزة",
                "/services/hardware/servers"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-hardware-repair-maintenance",
        "en": [
            "computer hardware repair maintenance",
            "printer network problem office support",
            "laptop repair or replace advice",
            "hardware maintenance contract office",
            "broken workstation repair service"
        ],
        "ar": [
            "صيانة واصلاح اجهزة كمبيوتر",
            "مشكلة طابعة وشبكة في المكتب",
            "تصليح لابتوب ولا استبداله",
            "عقد صيانة اجهزة للمكتب",
            "خدمة اصلاح محطة عمل عطلانة"
        ],
        "answerEn": "Repair depends on the fault, spare part availability and whether repair is economic compared with replacement, so we diagnose first and tell you honestly before you spend. Describe the device and symptoms, or ask about a maintenance arrangement for the office, and the admin team will confirm the route and cost.",
        "answerAr": "يعتمد الإصلاح على العطل وتوفر قطع الغيار وما إذا كان الإصلاح اقتصاديا مقارنة بالاستبدال، لذا نشخص أولا ونخبرك بصدق قبل أن تنفق. صف الجهاز والأعراض، أو اسأل عن ترتيب صيانة للمكتب، وسيؤكد فريق الإدارة الطريق والتكلفة.",
        "links": [
            [
                "Hardware maintenance",
                "صيانة الأجهزة",
                "/services/hardware/maintenance"
            ],
            [
                "Workstations",
                "محطات العمل",
                "/services/hardware/workstations"
            ]
        ]
    },
    {
        "id": "x-hardware-warranty-aftersales",
        "en": [
            "hardware warranty after sales support",
            "warranty period for purchased device",
            "return or exchange store product",
            "dead on arrival hardware replacement",
            "after sales service store order"
        ],
        "ar": [
            "ضمان الاجهزة وخدمة ما بعد البيع",
            "مدة ضمان الجهاز المشترى",
            "استرجاع او استبدال منتج المتجر",
            "استبدال جهاز وصل عطلان",
            "خدمة ما بعد البيع لطلب المتجر"
        ],
        "answerEn": "Warranty, return and exchange terms depend on the product and supplier, so they must be confirmed for the exact item rather than assumed. Check the product page, and if anything is unclear contact the admin team on +20 103 162 0990 or info@nexitsolu.com with your order details before buying or if a device arrives faulty.",
        "answerAr": "تعتمد شروط الضمان والاسترجاع والاستبدال على المنتج والمورد، لذا يجب تأكيدها للصنف الدقيق بدلا من افتراضها. تحقق من صفحة المنتج، وإذا كان أي شيء غير واضح تواصل مع فريق الإدارة على ‎+20 103 162 0990‎ أو info@nexitsolu.com مع بيانات طلبك قبل الشراء أو إذا وصل جهاز معيبا.",
        "links": [
            [
                "Store",
                "المتجر",
                "/store"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-company-who-nexit-cairo",
        "en": [
            "who is nexit solutions cairo egypt",
            "about nexit solutions company",
            "where is nexit located egypt",
            "nexit solutions services overview",
            "contact nexit phone email address"
        ],
        "ar": [
            "مين هي شركة nexit في القاهرة",
            "عن شركة NexIT Solutions",
            "مكان شركة nexit في مصر فين",
            "نظرة عامة على خدمات nexit",
            "تواصل مع nexit تليفون وايميل"
        ],
        "answerEn": "NexIT Solutions is an IT company based in Cairo, Egypt, covering digital services, hardware, hosting and VPS, IT accelerators, software and managed IT, plus an online store in EGP. You can reach us on +20 103 162 0990, info@nexitsolu.com or sales@nexitsolu.com, and the first consultation is free.",
        "answerAr": "NexIT Solutions هي شركة تقنية معلومات مقرها القاهرة، مصر، تغطي الخدمات الرقمية والأجهزة والاستضافة والخوادم الافتراضية ومسرعات تقنية المعلومات والبرمجيات وإدارة تقنية المعلومات، إضافة إلى متجر إلكتروني بالجنيه المصري. يمكنك التواصل معنا على ‎+20 103 162 0990‎ أو info@nexitsolu.com أو sales@nexitsolu.com، والاستشارة الأولى مجانية.",
        "links": [
            [
                "About NexIT",
                "عن NexIT",
                "/about"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-company-portfolio-work",
        "en": [
            "show portfolio previous work examples",
            "case studies past projects nexit",
            "examples of websites systems built",
            "client work samples portfolio request",
            "proof of experience similar project"
        ],
        "ar": [
            "عرض اعمال سابقة وبورتفوليو",
            "دراسات حالة ومشاريع سابقة",
            "امثلة مواقع وانظمة اتعملت",
            "عينات شغل عملاء وبورتفوليو",
            "دليل خبرة في مشروع مشابه"
        ],
        "answerEn": "Start with our case studies page for published examples. If you need examples closer to your project, tell us the type of work and the admin team will share what can be shared, respecting client confidentiality. We will not invent client names or results to win the work.",
        "answerAr": "ابدأ بصفحة دراسات الحالة للأمثلة المنشورة. وإذا كنت تحتاج أمثلة أقرب لمشروعك، أخبرنا بنوع العمل وسيشارك فريق الإدارة ما يمكن مشاركته، مع احترام سرية العملاء. لن نخترع أسماء عملاء أو نتائج لكسب العمل.",
        "links": [
            [
                "Case studies",
                "دراسات الحالة",
                "/resources/case-studies"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-company-why-choose-nexit",
        "en": [
            "why choose nexit solutions company",
            "what makes nexit different it partner",
            "reasons to work with nexit egypt",
            "nexit vs other it companies",
            "one partner hardware software support"
        ],
        "ar": [
            "ليه اختار شركة nexit",
            "ايه اللي يميز nexit كشريك تقني",
            "اسباب الشغل مع nexit في مصر",
            "nexit ولا شركات تقنية تانية",
            "شريك واحد اجهزة وبرمجيات ودعم"
        ],
        "answerEn": "One practical reason is range under one roof: hardware, hosting and VPS, software, digital and managed IT, so your systems are not split between vendors blaming each other. We also start with a free consultation, define scope before quoting, and put the agreed work in writing. Judge us on that process and the quotation, not on promises.",
        "answerAr": "سبب عملي واحد هو النطاق تحت سقف واحد: الأجهزة والاستضافة والخوادم الافتراضية والبرمجيات والرقمي وإدارة تقنية المعلومات، حتى لا تنقسم أنظمتك بين موردين يلوم كل منهم الآخر. نبدأ أيضا باستشارة مجانية، ونحدد النطاق قبل التسعير، ونضع العمل المتفق عليه كتابة. احكم علينا من هذه العملية وعرض السعر، لا من الوعود.",
        "links": [
            [
                "About NexIT",
                "عن NexIT",
                "/about"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-company-remote-egypt-clients",
        "en": [
            "work with clients outside cairo remote",
            "remote it services across egypt",
            "serve companies other governorates egypt",
            "online meetings remote project delivery",
            "nexit services outside egypt clients"
        ],
        "ar": [
            "الشغل مع عملاء بره القاهرة عن بعد",
            "خدمات تقنية عن بعد في مصر كلها",
            "خدمة شركات في محافظات تانية",
            "اجتماعات اونلاين وتسليم مشروع عن بعد",
            "خدمات nexit لعملاء بره مصر"
        ],
        "answerEn": "We are based in Cairo, Egypt, and much of our software, digital, hosting and support work can be delivered remotely with online meetings. Hardware, cabling and CCTV usually need a site visit, so tell us your location and the service you need, and the admin team will confirm honestly how it can be delivered and any travel cost.",
        "answerAr": "مقرنا القاهرة، مصر، وكثير من عملنا في البرمجيات والرقمي والاستضافة والدعم يمكن تسليمه عن بعد باجتماعات إلكترونية. عادة تحتاج الأجهزة والكابلات وكاميرات المراقبة زيارة موقع، لذا أخبرنا بمكانك والخدمة التي تحتاجها، وسيؤكد فريق الإدارة بصدق كيفية التسليم وأي تكلفة انتقال.",
        "links": [
            [
                "About NexIT",
                "عن NexIT",
                "/about"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-company-partner-pencil-studio",
        "en": [
            "pencil studio partner relationship nexit",
            "who is pencil studio partner",
            "design partner pencil studio nexit",
            "partners page nexit solutions",
            "work delivered with pencil studio"
        ],
        "ar": [
            "علاقة شريك Pencil Studio بـ nexit",
            "مين هو شريك Pencil Studio",
            "شريك التصميم Pencil Studio",
            "صفحة شركاء NexIT Solutions",
            "شغل بيتعمل مع Pencil Studio"
        ],
        "answerEn": "Pencil Studio is a partner of NexIT Solutions, listed on our partners page. If your project involves partner delivered work, the admin team will explain clearly who is responsible for each part before you sign, so accountability is never blurred between companies.",
        "answerAr": "Pencil Studio شريك لـ NexIT Solutions، ومدرج في صفحة شركائنا. إذا كان مشروعك يتضمن عملا يسلمه شريك، سيشرح فريق الإدارة بوضوح من المسؤول عن كل جزء قبل أن توقع، حتى لا تختلط المسؤولية بين الشركات أبدا.",
        "links": [
            [
                "Our partners",
                "شركاؤنا",
                "/about/partners"
            ],
            [
                "About NexIT",
                "عن NexIT",
                "/about"
            ]
        ]
    },
    {
        "id": "x-company-free-consultation",
        "en": [
            "book free consultation nexit",
            "free it consultation how it works",
            "talk to consultant before quotation",
            "free advice choose right service",
            "consultation meeting cairo online"
        ],
        "ar": [
            "حجز استشارة مجانية مع nexit",
            "استشارة تقنية مجانية بتشتغل ازاي",
            "كلام مع مستشار قبل عرض السعر",
            "نصيحة مجانية لاختيار الخدمة الصح",
            "اجتماع استشارة القاهرة او اونلاين"
        ],
        "answerEn": "The first consultation is free and carries no obligation. Tell us the problem or goal, in Cairo or online, and we will ask about your current setup, explain the realistic options and the next step, which is usually a scoped quotation. Call +20 103 162 0990 or email sales@nexitsolu.com to arrange it.",
        "answerAr": "الاستشارة الأولى مجانية ولا تحمل أي التزام. أخبرنا بالمشكلة أو الهدف، في القاهرة أو عبر الإنترنت، وسنسأل عن إعدادك الحالي ونشرح الخيارات الواقعية والخطوة التالية، وهي عادة عرض سعر محدد النطاق. اتصل على ‎+20 103 162 0990‎ أو راسل sales@nexitsolu.com لترتيبها.",
        "links": [
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-objection-freelancer-cheaper",
        "en": [
            "freelancer is cheaper than company",
            "why not hire a freelancer instead",
            "company vs freelancer software project",
            "freelancer disappeared project risk",
            "cheaper individual developer offer"
        ],
        "ar": [
            "الفريلانسر ارخص من الشركة",
            "ليه ما اشتغلش مع فريلانسر",
            "شركة ولا فريلانسر لمشروع برمجيات",
            "الفريلانسر اختفى ومخاطرة المشروع",
            "عرض مطور فردي ارخص"
        ],
        "answerEn": "A freelancer can be the right choice for a small, well defined task, and sometimes cheaper. A company makes more sense when the work needs several skills, documentation, continuity if one person is unavailable, and a contract with a business that stays accountable after launch. Compare scope, support and handover in writing, not only the headline price.",
        "answerAr": "قد يكون العمل الحر الخيار الصحيح لمهمة صغيرة محددة جيدا، وأحيانا أرخص. وتكون الشركة أنسب عندما يحتاج العمل مهارات متعددة وتوثيقا واستمرارية إذا غاب شخص واحد، وعقدا مع شركة تظل مسؤولة بعد الإطلاق. قارن النطاق والدعم والتسليم كتابة، لا السعر المعلن فقط.",
        "links": [
            [
                "About NexIT",
                "عن NexIT",
                "/about"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-objection-cheaper-quote-elsewhere",
        "en": [
            "another company gave cheaper quotation",
            "can you match competitor price",
            "your price is higher than others",
            "discount cheaper price negotiation",
            "compare quotations different scope"
        ],
        "ar": [
            "شركة تانية ادتني عرض سعر ارخص",
            "ينفع تطابقوا سعر المنافس",
            "سعركم اعلى من غيركم",
            "خصم وتفاوض على سعر ارخص",
            "مقارنة عروض اسعار نطاق مختلف"
        ],
        "answerEn": "Share the competing quotation if you can, because cheaper offers often exclude items such as support, revisions, integrations or handover. We will compare scope line by line and tell you honestly where the difference is. We cannot promise to match any price, but the admin team will confirm our best written offer for the agreed scope.",
        "answerAr": "شارك عرض السعر المنافس إن استطعت، لأن العروض الأرخص غالبا تستبعد بنودا مثل الدعم أو المراجعات أو التكاملات أو التسليم. سنقارن النطاق بندا ببند ونخبرك بصدق أين الفرق. لا نستطيع الوعد بمطابقة أي سعر، لكن فريق الإدارة سيؤكد أفضل عرض مكتوب لدينا للنطاق المتفق عليه.",
        "links": [
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-objection-guarantee-results",
        "en": [
            "do you guarantee project results",
            "guarantee sales marketing results",
            "guarantee software works perfectly",
            "success guarantee before signing",
            "what guarantee do i get contract"
        ],
        "ar": [
            "بتضمنوا نتائج المشروع ولا لا",
            "ضمان مبيعات ونتائج تسويق",
            "ضمان البرنامج يشتغل من غير اخطاء",
            "ضمان نجاح قبل التوقيع",
            "ايه الضمان اللي هاخده في العقد"
        ],
        "answerEn": "We will not guarantee sales, rankings or a flawless system, because those depend on factors outside any provider control. What we can do is define deliverables, acceptance checks and support terms in writing before work starts, so you know exactly what you are buying and what happens if something we delivered does not match the agreement.",
        "answerAr": "لن نضمن مبيعات أو ترتيبا أو نظاما بلا عيوب، لأن ذلك يعتمد على عوامل خارج سيطرة أي مزود. ما نستطيع فعله هو تحديد المخرجات وفحوصات القبول وشروط الدعم كتابة قبل بدء العمل، حتى تعرف بالضبط ما تشتريه وما يحدث إذا لم يطابق ما سلمناه الاتفاق.",
        "links": [
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-objection-nda-confidentiality",
        "en": [
            "sign nda before sharing project idea",
            "non disclosure agreement confidentiality",
            "keep my business idea confidential",
            "nda for software project discussion",
            "share sensitive data safely consultation"
        ],
        "ar": [
            "توقيع اتفاقية سرية قبل مشاركة الفكرة",
            "اتفاقية عدم افصاح وسرية",
            "الحفاظ على سرية فكرة شركتي",
            "nda لمناقشة مشروع برمجيات",
            "مشاركة بيانات حساسة بامان في الاستشارة"
        ],
        "answerEn": "If you need an NDA before sharing sensitive details, say so before the consultation and send the document or ask the admin team how it is handled. Do not send passwords or sensitive data in a first message. We can usually discuss the general problem and scope first, then agree confidentiality in writing before deeper access.",
        "answerAr": "إذا كنت تحتاج اتفاقية سرية قبل مشاركة تفاصيل حساسة، قل ذلك قبل الاستشارة وأرسل المستند أو اسأل فريق الإدارة عن كيفية التعامل معه. لا ترسل كلمات مرور أو بيانات حساسة في أول رسالة. عادة يمكننا مناقشة المشكلة العامة والنطاق أولا، ثم الاتفاق على السرية كتابة قبل وصول أعمق.",
        "links": [
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-objection-contract-terms",
        "en": [
            "contract agreement before starting project",
            "what is in service contract terms",
            "sign contract scope payment delivery",
            "terms and conditions project work",
            "written agreement quotation acceptance"
        ],
        "ar": [
            "عقد واتفاق قبل بدء المشروع",
            "ايه اللي في عقد الخدمة وشروطه",
            "توقيع عقد نطاق ودفع وتسليم",
            "شروط واحكام عمل المشروع",
            "اتفاق مكتوب وقبول عرض السعر"
        ],
        "answerEn": "Work should start from a written agreement based on the accepted quotation, covering scope, deliverables, price, payment terms and responsibilities on both sides. If any term matters to you, raise it before signing and ask the admin team to confirm it in the document, because verbal promises are hard to rely on later.",
        "answerAr": "يجب أن يبدأ العمل من اتفاق مكتوب مبني على عرض السعر المقبول، يغطي النطاق والمخرجات والسعر وشروط الدفع ومسؤوليات الطرفين. إذا كان أي شرط مهما لك، اطرحه قبل التوقيع واطلب من فريق الإدارة تأكيده في المستند، لأن الوعود الشفهية يصعب الاعتماد عليها لاحقا.",
        "links": [
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-objection-code-ownership",
        "en": [
            "who owns the code after project",
            "code ownership intellectual property software",
            "do i own my website code",
            "transfer code ownership to client",
            "copyright custom software developed"
        ],
        "ar": [
            "مين يملك الكود بعد المشروع",
            "ملكية الكود والملكية الفكرية للبرمجيات",
            "هل املك كود موقعي",
            "نقل ملكية الكود للعميل",
            "حقوق نشر البرنامج المخصص"
        ],
        "answerEn": "Code ownership and intellectual property must be defined in your contract, because they depend on what was built, what pre existing components or licences are inside it and what you paid for. Raise ownership before signing and ask the admin team to state it explicitly in writing, rather than assuming it either way.",
        "answerAr": "يجب تحديد ملكية الكود والملكية الفكرية في عقدك، لأنها تعتمد على ما تم بناؤه والمكونات أو التراخيص الموجودة مسبقا داخله وما دفعته. اطرح الملكية قبل التوقيع واطلب من فريق الإدارة ذكرها صراحة كتابة، بدلا من افتراضها في أي اتجاه.",
        "links": [
            [
                "Custom software",
                "البرمجيات المخصصة",
                "/services/software/custom"
            ],
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ]
        ]
    },
    {
        "id": "x-objection-source-files-delivery",
        "en": [
            "deliver source files after project",
            "source code handover files access",
            "design source files included delivery",
            "repository access source code client",
            "what files do i receive handover"
        ],
        "ar": [
            "تسليم الملفات المصدرية بعد المشروع",
            "تسليم الكود المصدري والملفات والوصول",
            "ملفات تصميم مصدرية مشمولة في التسليم",
            "وصول مستودع الكود للعميل",
            "ايه الملفات اللي هستلمها في التسليم"
        ],
        "answerEn": "Source files, repository access, credentials and documentation included in handover should be listed in the quotation and contract before work starts, because they differ between software, design and marketing work. Ask the admin team to itemise the handover list for your project so there is no surprise at the end.",
        "answerAr": "يجب إدراج الملفات المصدرية ووصول المستودع وبيانات الاعتماد والتوثيق المشمول في التسليم في عرض السعر والعقد قبل بدء العمل، لأنها تختلف بين البرمجيات والتصميم والتسويق. اطلب من فريق الإدارة تفصيل قائمة التسليم لمشروعك حتى لا تكون هناك مفاجأة في النهاية.",
        "links": [
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ],
            [
                "Software services",
                "خدمات البرمجيات",
                "/services/software"
            ]
        ]
    },
    {
        "id": "x-objection-payment-terms-installments",
        "en": [
            "payment terms installments project",
            "pay in installments software project",
            "deposit advance payment before work",
            "invoice payment methods project services",
            "pay quotation invoice pdf bank"
        ],
        "ar": [
            "شروط الدفع والتقسيط للمشروع",
            "الدفع على اقساط لمشروع برمجيات",
            "دفعة مقدمة قبل الشغل",
            "طرق دفع فاتورة خدمات المشروع",
            "دفع فاتورة عرض السعر pdf"
        ],
        "answerEn": "Payment terms, including any deposit or instalments, depend on the project and must be confirmed in the quotation and contract before work starts. Invoices and quotations are available as PDFs. For store orders, payment is by cash on delivery, e-wallet or InstaPay in EGP. Ask sales@nexitsolu.com to confirm the terms for your specific project.",
        "answerAr": "تعتمد شروط الدفع، بما في ذلك أي دفعة مقدمة أو أقساط، على المشروع ويجب تأكيدها في عرض السعر والعقد قبل بدء العمل. الفواتير وعروض الأسعار متاحة بصيغة PDF. ولطلبات المتجر، الدفع عند الاستلام أو بالمحفظة الإلكترونية أو إنستاباي بالجنيه المصري. اطلب من sales@nexitsolu.com تأكيد الشروط لمشروعك المحدد.",
        "links": [
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ],
            [
                "Store",
                "المتجر",
                "/store"
            ]
        ]
    },
    {
        "id": "x-objection-revisions-not-satisfied",
        "en": [
            "what if i am not satisfied revisions",
            "revision rounds design software changes",
            "request changes after delivery scope",
            "fix delivered work not as agreed",
            "change request extra cost process"
        ],
        "ar": [
            "لو مش راضي عن الشغل والمراجعات",
            "جولات مراجعة تصميم وتعديلات برمجيات",
            "طلب تغييرات بعد التسليم والنطاق",
            "اصلاح شغل مسلم مش زي المتفق",
            "طلب تغيير وتكلفة اضافية ازاي"
        ],
        "answerEn": "If delivered work does not match the agreed scope, tell us specifically what differs and we will address it under the agreement. New requests outside the scope are handled as a change request with a price agreed before extra work. Revision rounds included in your project should be stated in the quotation, so check them before signing.",
        "answerAr": "إذا لم يطابق العمل المسلم النطاق المتفق عليه، أخبرنا تحديدا بما يختلف وسنعالجه بموجب الاتفاق. وتعامل الطلبات الجديدة خارج النطاق كطلب تغيير بسعر يتفق عليه قبل العمل الإضافي. يجب ذكر جولات المراجعة المشمولة في مشروعك في عرض السعر، لذا تحقق منها قبل التوقيع.",
        "links": [
            [
                "Request a quotation",
                "طلب عرض سعر",
                "/quotation/request"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-objection-vendor-lockin-exit",
        "en": [
            "vendor lock in leave nexit later",
            "move away from nexit handover exit",
            "can i change provider after contract",
            "exit plan data export handover",
            "dependency on one it provider risk"
        ],
        "ar": [
            "الارتباط بمورد واحد وترك nexit بعدين",
            "الانتقال من nexit وتسليم الخروج",
            "ينفع اغير المزود بعد العقد",
            "خطة خروج وتصدير بيانات وتسليم",
            "مخاطرة الاعتماد على مزود تقني واحد"
        ],
        "answerEn": "Ask about exit before you sign: what data can be exported, which accounts and domains are in your name, and what handover is included if you move provider. The admin team should confirm these points in writing for your service, because they differ between hosting, software and managed IT agreements.",
        "answerAr": "اسأل عن الخروج قبل أن توقع: ما البيانات التي يمكن تصديرها، وأي حسابات ونطاقات باسمك، وما التسليم المشمول إذا انتقلت لمزود آخر. يجب أن يؤكد فريق الإدارة هذه النقاط كتابة لخدمتك، لأنها تختلف بين اتفاقات الاستضافة والبرمجيات وإدارة تقنية المعلومات.",
        "links": [
            [
                "Managed IT",
                "إدارة تقنية المعلومات",
                "/services/managed-it"
            ],
            [
                "Hosting and VPS",
                "الاستضافة والخوادم الافتراضية",
                "/services/hosting-vps"
            ]
        ]
    },
    {
        "id": "x-why-choose-us",
        "en": [
            "why choose nexit",
            "why choose you",
            "why nexit",
            "what makes you different"
        ],
        "ar": [
            "ليه اختاركم",
            "ليه اختار نيكسيت",
            "ايه اللي يميزكم",
            "اشمعنى انتم"
        ],
        "answerEn": "NexIT combines software, infrastructure, hosting, digital services and managed IT under one team in Cairo, with a free consultation, scoped quotations before you commit, and support after delivery. Tell us your goal and we will show the fit honestly.",
        "answerAr": "NexIT بتجمع البرمجيات والبنية التحتية والاستضافة والخدمات الرقمية وإدارة تقنية المعلومات في فريق واحد في القاهرة، مع استشارة مجانية وعرض سعر محدد النطاق قبل الالتزام ودعم بعد التسليم. قولنا هدفك وهنوضحلك المناسبة بصراحة.",
        "links": [
            [
                "Our services",
                "خدماتنا",
                "/services"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
        "id": "x-delivery-timing-general",
        "en": [
            "when is delivery",
            "delivery timing",
            "how long is delivery",
            "when will i receive it"
        ],
        "ar": [
            "امتى التسليم",
            "ميعاد التسليم",
            "التسليم بياخد قد ايه",
            "امتى هستلم"
        ],
        "answerEn": "Delivery timing depends on whether it is a store order or a service project. Store orders show shipping details at checkout and in your profile; service timelines are confirmed in the quotation before starting. For a specific order, contact info@nexitsolu.com with its details.",
        "answerAr": "ميعاد التسليم بيعتمد على نوع الطلب: طلبات المتجر تفاصيل شحنها بتظهر عند إتمام الشراء وفي حسابك، ومدد الخدمات بتتأكد في عرض السعر قبل البدء. لطلب معين تواصل على info@nexitsolu.com ببياناته.",
        "links": [
            [
                "My profile",
                "حسابي",
                "/profile"
            ],
            [
                "Contact us",
                "تواصل معنا",
                "/contact"
            ]
        ]
    },
    {
            "answerAr": "مدة التنفيذ بتتحدد حسب نوع الخدمة وحجم الشغل والمتطلبات. قولي اسم الخدمة أو اطلب عرض سعر مجاني، والفريق هيحدد لك مدة واقعية وخطة تنفيذ قبل ما نبدأ، من غير وعود عامة.",
            "answerEn": "Delivery time depends on the service, scope, and requirements. Tell me the service name or request a free quotation, and the team will confirm a realistic timeline and plan before work starts, with no generic promises.",
            "ar": [
                    "الخدمة دي بتاخد وقت قد ايه",
                    "الشغل بيخلص في قد ايه",
                    "مدة التنفيذ قد ايه عموما",
                    "هتخلصوا امتى",
                    "التنفيذ بياخد كام يوم"
            ],
            "en": [
                    "how long does the service take",
                    "how long will the work take",
                    "general delivery timeline",
                    "when will you finish the work"
            ],
            "id": "x-generic-timeline",
            "links": [
                    [
                            "Request a Quotation",
                            "اطلب عرض سعر",
                            "/quotation/request"
                    ],
                    [
                            "Our Services",
                            "خدماتنا",
                            "/services"
                    ]
            ]
    },
    {
            "answerAr": "بعد التسليم بنراجع معاك النتيجة ونتأكد إنها مطابقة للمتفق عليه، ولو فيه ملاحظات أو تعديلات ضمن نطاق الاتفاق بنتابعها معاك، وتقدر تتواصل مع الدعم أو تطلب خدمة متابعة أو اشتراك صيانة حسب احتياجك.",
            "answerEn": "After delivery we review the result with you and confirm it matches the agreement. Notes or revisions within the agreed scope are followed up with you, and you can contact support or request a follow-up service or maintenance subscription as needed.",
            "ar": [
                    "ايه اللي هيحصل بعد ما استلم الشغل",
                    "بعد التسليم بيحصل ايه",
                    "لو فيه ملاحظات بعد الاستلام",
                    "الدعم بعد التسليم شكله ايه"
            ],
            "en": [
                    "what happens after delivery",
                    "what happens after i receive the work",
                    "support after delivery",
                    "revisions after handover"
            ],
            "id": "x-generic-after-delivery",
            "links": [
                    [
                            "Contact Us",
                            "تواصل معنا",
                            "/contact"
                    ],
                    [
                            "Our Services",
                            "خدماتنا",
                            "/services"
                    ]
            ]
    },
]

export const NEXBOT_EXPANDED_MANUAL_INTENTS: NexbotIntent[] = MANUAL_SPECS.map((spec) => ({
    id: spec.id,
    keywords: { en: spec.en, ar: spec.ar },
    answer: { en: spec.answerEn, ar: spec.answerAr },
    suggestions: sug(["services", "order", "contact"]),
    links: (spec.links ?? []).map(([labelEn, labelAr, href]) => ({ labelEn, labelAr, href })),
}))

export const NEXBOT_DEEP_SERVICE_INTENTS: NexbotIntent[] = SERVICE_INFO.flatMap(deepIntents)

export const NEXBOT_DEEP_CATEGORY_INTENTS: NexbotIntent[] = CATEGORIES.flatMap(categoryDeepIntents)
