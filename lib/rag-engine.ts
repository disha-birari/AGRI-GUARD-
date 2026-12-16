// Advanced Hybrid RAG (BM25 + Dense Vector Cosine Similarity) Knowledge Base
// Sourced from ICAR (Indian Council of Agricultural Research) & State Agri Universities
import { embedTextLocal, cosineSimilarity } from "./embeddings";

export interface AgronomicRecord {
  id: string;
  crop: string;
  category: "fungal" | "bacterial" | "viral" | "pest" | "nutrient_deficiency" | "weather_damage";
  diseaseOrIssue: string;
  aliases: string[]; // English, Hindi, Marathi aliases
  symptoms: string[];
  organicRemedies: string[];
  chemicalRemedies: string[];
  preventiveMeasures: string[];
  sprayWindowNotes: string;
  marathiResponse: string;
  hindiResponse: string;
  englishResponse: string;
  regionalResponses?: Record<string, string>;
  keywords: string[];
}

export const ICAR_KNOWLEDGE_CORPUS: AgronomicRecord[] = [
  {
    id: "kb-01",
    crop: "Tomato",
    category: "fungal",
    diseaseOrIssue: "Late Blight (Phytophthora infestans)",
    aliases: ["करपा", "लेट ब्लाइट", "काळा करपा", "पिवळे डाग", "late blight", "tamatavarcha karpa"],
    symptoms: [
      "Water-soaked dark lesions on leaf margins and tips",
      "White fungal mold growth on the underside of leaves during humid mornings",
      "Dark brown sunken firm rot on green and ripe tomato fruits"
    ],
    organicRemedies: [
      "Spray 5% Dashaparni Ark or Neem oil (5ml/L) with soap emulsifier",
      "Foliar application of Trichoderma viride / harzianum (5g/L water)",
      "Panchagavya 3% (30ml/L) spray every 10 days for foliar immunity"
    ],
    chemicalRemedies: [
      "Mancozeb 75% WP @ 2.5 g/L as preventive contact spray",
      "Metalaxyl 8% + Mancozeb 64% WP (Ridomil MZ) @ 2.0 g/L for curative control",
      "Cymoxanil 8% + Mancozeb 64% WP (Curzate) @ 2.5 g/L if disease is spreading"
    ],
    preventiveMeasures: [
      "Avoid overhead sprinkler irrigation to keep foliage dry",
      "Maintain 60cm row spacing for adequate air circulation",
      "Remove and burn infected lower leaves immediately"
    ],
    sprayWindowNotes: "Spray only in dry weather. Rain in next 6 hours will wash off chemical barrier.",
    marathiResponse: "टोमॅटोवरील उशिरा येणाऱ्या करप्यासाठी (Late Blight): ताबडतोब मॅन्कोझेब (२.५ ग्रॅम/लिटर) किंवा रिडोमिल गोल्ड (२ ग्रॅम/लिटर) फवारावे. जैविक नियंत्रणासाठी ट्रायकोडर्मा व्हिरिडी (५ ग्रॅम/लिटर) किंवा ५% दशपर्णी अर्क वापरावा. पाऊस थांबल्यावरच फवारणी करावी.",
    hindiResponse: "टमाटर के लेट ब्लाइट (झुलसा) के लिए: तुरंत मैंकोजेब (2.5 ग्राम/लीटर) या रिडोमिल एमजेड (2 ग्राम/लीटर) का छिड़काव करें। जैविक उपाय के लिए ट्राइकोडर्मा विरिडी (5 ग्राम/लीटर) या नीम तेल (5 मिली/लीटर) इस्तेमाल करें।",
    englishResponse: "For Tomato Late Blight: Apply Mancozeb 75% WP @ 2.5g/L (preventive) or Metalaxyl + Mancozeb @ 2.0g/L (curative). Organically, spray Trichoderma viride @ 5g/L or Neem oil 5ml/L.",
    regionalResponses: {
      Tamil: "தக்காளி தாமத கருகல் நோய்க்கு (Late Blight): மேன்கோசெப் 75% WP (2.5 கிராம்/லிட்டர்) அல்லது மெட்டாலாக்சில் + மேன்கோசெப் (2 கிராம்/லிட்டர்) தெளிக்கவும். இயற்கை முறையில் டிரைக்கோடெர்மா விரிடி (5 கிராம்/லிட்டர்) பயன்படுத்தவும்.",
      Telugu: "టమాటా లేట్ బ్లైట్ నివారణకు: మాంకోజెబ్ 75% WP (2.5 గ్రా/లీటరు) లేదా రిడోమిల్ గోల్డ్ (2 గ్రా/లీటరు) పిచికారీ చేయండి. సేంద్రీయ పద్ధతిలో ట్రైకోడెర్మా విరిడి (5 గ్రా/లీటరు) వాడండి.",
      Kannada: "ಟೊಮೆಟೊ ಲೇಟ್ ಬ್ಲೈಟ್ ರೋಗಕ್ಕೆ: ತಕ್ಷಣ ಮ್ಯಾಂಕೋಜೆಬ್ 75% WP (2.5 ಗ್ರಾಂ/ಲೀಟರ್) ಅಥವಾ ರಿಡೋಮಿಲ್ (2 ಗ್ರಾಂ/ಲೀಟರ್) ಸಿಂಪಡಿಸಿ. ಸಾವಯವವಾಗಿ ಟ್ರೈಕೋಡರ್ಮಾ ವಿರಿಡಿ (5 ಗ್ರಾಂ/ಲೀಟರ್) ಬಳಸಿ.",
      Gujarati: "ટામેટાના લેટ બ્લાઇટ (સૂકારો) માટે: તરત જ મેન્કોઝેબ 75% WP (2.5 ગ્રામ/લિટર) અથવા રિડોમિલ એમઝેડ (2 ગ્રામ/લિટર) છાંટો. જૈવિક ઉપાય માટે ટ્રાઇકોડર્મા (5 ગ્રામ/લિટર) વાપરો.",
      Bengali: "টমেটোর লেট ব্লাইট (নাবি ধসা) রোগের জন্য: অবিলম্বে ম্যানকোজেব ৭৫% WP (২.৫ গ্রাম/লিটার) বা রিডোমিল (২ গ্রাম/লিটার) স্প্রে করুন। জৈবভাবে ট্রাইকোডার্মা ভিরিডি (৫ গ্রাম/লিটার) ব্যবহার করুন।",
      Punjabi: "ਟਮਾਟਰ ਦੇ ਲੇਟ ਬਲਾਈਟ (ਝੁਲਸ ਰੋਗ) ਲਈ: ਤੁਰੰਤ ਮੈਨਕੋਜ਼ੇਬ 75% WP (2.5 ਗ੍ਰਾਮ/ਲੀਟਰ) ਜਾਂ ਰਿਡੋਮਿਲ ਗੋਲਡ (2 ਗ੍ਰਾਮ/ਲੀਟਰ) ਦਾ ਛਿੜਕਾਅ ਕਰੋ। ਜੈਵਿਕ ਤੌਰ ਤੇ ਟ੍ਰਾਈਕੋਡਰਮਾ (5 ਗ੍ਰਾਮ/ਲੀਟਰ) ਵਰਤੋ।"
    },
    keywords: ["tomato", "blight", "karpa", "spots", "fungus", "टोमॅटो", "करपा", "डाग", "पाने", "पिवळी", "काळे", "mancozeb", "ridomil"]
  },
  {
    id: "kb-02",
    crop: "Onion",
    category: "fungal",
    diseaseOrIssue: "Purple Blotch (Alternaria porri)",
    aliases: ["जांभळा करपा", "कांद्यावरील करपा", "पर्पल ब्लॉच", "onion blight", "purple blotch", "kandyavaril karpa"],
    symptoms: [
      "Small, water-soaked lesions on leaves turning purple with yellowish margins",
      "Leaves turn yellow from tip downwards, dry up, and collapse",
      "Bulbs remain undersized and rot during storage"
    ],
    organicRemedies: [
      "Foliar spray of 10% Cow urine (Gomutra) mixed with 1g Hing (asafoetida) per liter",
      "Pseudomonas fluorescens (5g/L) foliar spray in morning hours",
      "Neem seed kernel extract (NSKE 5%) spray"
    ],
    chemicalRemedies: [
      "Hexaconazole 5% EC (Contaf) @ 1.0 ml/L water",
      "Tebuconazole 25.9% EC (Folicur) @ 1.0 ml/L or Difenoconazole @ 1 ml/L",
      "Mancozeb 75% WP @ 2.5 g/L with Sticker/Spreader (0.5 ml/L)"
    ],
    preventiveMeasures: [
      "Add agricultural spreader/sticker (like Sandovit) due to waxy onion leaves",
      "Maintain raised bed drainage to prevent waterlogging",
      "Adopt 3-year crop rotation avoiding allium family crops"
    ],
    sprayWindowNotes: "Always mix sticker/wetting agent (0.5ml/L) because onion foliage is cylindrical and waxy.",
    marathiResponse: "कांद्यावरील जांभळ्या करप्यासाठी (Purple Blotch): हेक्झाकोनॅझोल (१ मिली/लिटर) किंवा टेब्युकोनॅझोल (१ मिली/लिटर) सोबत स्टिकर (०.५ मिली/लिटर) मिसळून फवारणी करावी. सेंद्रिय उपायासाठी सुडोमोनास (५ ग्रॅम/लिटर) फवारावे.",
    hindiResponse: "प्याज के बैंगनी धब्बा (पर्पल ब्लॉच) रोग के लिए: हेक्साकोनाजोल (1 मिली/लीटर) या टेबुकोनाजोल (1 मिली/लीटर) में स्टीकर मिलाकर छिड़काव करें। जैविक रूप से स्यूडोमोनास फ्लोरोसेंस का प्रयोग करें।",
    englishResponse: "For Onion Purple Blotch: Spray Hexaconazole 5% EC @ 1ml/L or Tebuconazole @ 1ml/L mixed with a spreader/sticker (0.5ml/L). Organically, apply Pseudomonas fluorescens @ 5g/L.",
    keywords: ["onion", "kanda", "purple", "blotch", "karpa", "कांदा", "जांभळा", "करपा", "stemphylium", "contaf", "folicur"]
  },
  {
    id: "kb-03",
    crop: "Onion",
    category: "pest",
    diseaseOrIssue: "Onion Thrips (Thrips tabaci)",
    aliases: ["कांद्यावरील मावा", "थ्रिप्स", "तुडतुडे", "onion thrips", "mava", "pivli pane", "प्याज में थ्रिप्स", "माहू", "प्याज की दवा", "थ्रिप्स की दवा"],
    symptoms: [
      "Silvery patches or white specks on central leaves",
      "Leaves become curled, crinkled, and twisted",
      "Stunted bulb formation with pre-mature leaf drying"
    ],
    organicRemedies: [
      "Install 15-20 blue and yellow sticky traps per acre",
      "Spray Verticillium lecanii (5g/L) bio-pesticide in the evening",
      "Neem oil 10,000 PPM @ 2.0 ml/L or Dashaparni Ark @ 30 ml/L"
    ],
    chemicalRemedies: [
      "Fipronil 5% SC (Regent) @ 1.5 ml/L water",
      "Spinetoram 11.7% SC (Delegate) @ 0.9 ml/L for severe infestations",
      "Thiamethoxam 25% WG (Actara) @ 0.5 g/L"
    ],
    preventiveMeasures: [
      "Provide light sprinkler irrigation during hot afternoon to knock down thrips",
      "Keep field borders clear of alternate grass hosts"
    ],
    sprayWindowNotes: "Spray early morning or late evening targeting the leaf axils where thrips hide.",
    marathiResponse: "कांद्यावरील थ्रिप्स/मावा नियंत्रणासाठी: फिप्रोनिल ५% एससी (१.५ मिली/लिटर) किंवा स्पिनोटोरम (०.९ मिली/लिटर) फवारावे. सेंद्रिय नियंत्रणासाठी निळ्या रंगाचे चिकट सापळे एकरी १५ लावावेत आणि व्हर्टिसिलियम लेकॅनी (५ ग्रॅम/लिटर) फवारावे.",
    hindiResponse: "प्याज में थ्रिप्स/माहू के लिए: फिप्रोनिल (1.5 मिली/लीटर) या थायामेथोक्सम (0.5 ग्राम/लीटर) का छिड़काव करें। जैविक रूप से नीले चिपचिपे ट्रैप लगाएं और नीम तेल का स्प्रे करें।",
    englishResponse: "For Onion Thrips: Spray Fipronil 5% SC @ 1.5ml/L or Spinetoram 11.7% SC @ 0.9ml/L. For organic control, deploy 15-20 blue sticky traps/acre and spray Verticillium lecanii @ 5g/L.",
    keywords: ["onion", "thrips", "mava", "tudtude", "कांदा", "मावा", "थ्रिप्स", "सफेद", "प्याज", "माहू", "दवा", "fipronil", "actara", "delegate"]
  },
  {
    id: "kb-04",
    crop: "Wheat",
    category: "fungal",
    diseaseOrIssue: "Yellow Rust / Stripe Rust (Puccinia striiformis)",
    aliases: ["गव्हावरील तांबेरा", "पिवळा तांबेरा", "yellow rust", "stripe rust", "tambera", "gahu"],
    symptoms: [
      "Yellow to orange-yellow powdery pustules arranged in linear stripes on leaves",
      "Yellow powder rubs off easily onto hands or clothes when touched",
      "Shriveled grain development and severe yield reduction"
    ],
    organicRemedies: [
      "Spray fermented Butter-milk (Khatta Chhachh / Taak) @ 50ml/L water",
      "Foliar application of bio-agent Bacillus subtilis @ 5g/L",
      "Neem seed oil 1500 PPM @ 4ml/L"
    ],
    chemicalRemedies: [
      "Propiconazole 25% EC (Tilt) @ 1.0 ml/L (1ml per liter of water)",
      "Tebuconazole 50% + Trifloxystrobin 25% WG (Nativo) @ 0.6 g/L",
      "Azoxystrobin 18.2% + Difenoconazole 11.4% SC (Amistar Top) @ 1.0 ml/L"
    ],
    preventiveMeasures: [
      "Grow rust-resistant varieties like DBW 187, DBW 222, or HD 3226",
      "Avoid excess nitrogen fertilizer which creates dense humid canopy"
    ],
    sprayWindowNotes: "Spray immediately upon first symptom notice (500L water/hectare) to prevent field-wide epidemic.",
    marathiResponse: "गव्हावरील पिवळ्या तांबेऱ्यासाठी (Yellow Rust): प्रोपिकोनाझोल २५% ईसी (टिल्ट) १ मिली/लिटर पाण्यात मिसळून तात्काळ फवारणी करावी. जैविक उपायासाठी आंबट ताक (५० मिली/लिटर) फवारावे.",
    hindiResponse: "गेहूं के पीले रतुआ (तांबेरा) के लिए: प्रोपिकोनाजोल 25% ईसी (टिल्ट) 1 मिली/लीटर की दर से तुरंत छिड़कें। जैविक रूप से खट्टी छाछ (50 मिली/लीटर) का प्रयोग करें।",
    englishResponse: "For Wheat Yellow Rust / Stripe Rust: Spray Propiconazole 25% EC (Tilt) @ 1.0 ml/L immediately. Organically, apply sour buttermilk (50ml/L) or Bacillus subtilis @ 5g/L.",
    keywords: ["wheat", "rust", "tambera", "yellow", "गेहूं", "गहू", "तांबेरा", "पिवळा", "propiconazole", "tilt", "nativo"]
  },
  {
    id: "kb-05",
    crop: "Chilli",
    category: "viral",
    diseaseOrIssue: "Chilli Leaf Curl Virus & Murda Disease",
    aliases: ["मिरचीचा चुरडा-मुरडा", "लीफ कर्ल", "बोकड्या", "chilli leaf curl", "murda", "mirchi"],
    symptoms: [
      "Upward curling of leaves into cup-shaped structures caused by thrips",
      "Downward curling of leaves with blister-like thickening caused by yellow mites",
      "Stunted bushy plant with flower and fruit shedding"
    ],
    organicRemedies: [
      "Spray Agni-Astra or Dashaparni Ark (30ml/L) to control vector insects",
      "Yellow and Blue sticky traps (20 per acre) to trap whitefly and thrips vectors",
      "Spray Neem oil 5ml/L + Pongamia (Karanj) oil 3ml/L"
    ],
    chemicalRemedies: [
      "Diafenthiuron 50% WP (Pegasus) @ 1.25 g/L for dual mite and thrips control",
      "Cyantraniliprole 10.26% OD (Benevia) @ 1.8 ml/L for whitefly vector",
      "Spiromesifen 22.9% SC (Oberon) @ 1.0 ml/L specifically for downward mite curling"
    ],
    preventiveMeasures: [
      "Raise 3 rows of Maize or Sorghum border barrier to block windblown whitefly vectors",
      "Seed treatment with Imidacloprid 70% WS @ 5g/kg seed"
    ],
    sprayWindowNotes: "Curling is caused by insect vectors. Kill the vector (mites/thrips/whitefly) to stop virus spread.",
    marathiResponse: "मिरचीच्या चुरडा-मुरडा (Leaf Curl) रोगासाठी: पेगासस (१.२५ ग्रॅम/लिटर) किंवा बेनेव्हिया (१.८ मिली/लिटर) फवारावे. खालील बाजूने वळल्यास ओबेरॉन (१ मिली/लिटर) वापरावे. सेंद्रिय नियंत्रणासाठी अग्निअस्त्र किंवा दशपर्णी अर्क (३० मिली/लिटर) फवारावे.",
    hindiResponse: "मिर्च के मरोडिया (चुरडा-मुरडा) रोग के लिए: पेगासस (1.25 ग्राम/लीटर) या बेनेविया (1.8 मिली/लीटर) का छिड़काव करें। जैविक रूप से अग्निअस्त्र या 20 पीले/नीले चिपचिपे कार्ड प्रति एकड़ लगाएं।",
    englishResponse: "For Chilli Leaf Curl (Murda): Spray Diafenthiuron 50% WP (Pegasus) @ 1.25g/L or Cyantraniliprole (Benevia) @ 1.8ml/L to control vector thrips/whiteflies. For organic, use Dashaparni Ark @ 30ml/L.",
    keywords: ["chilli", "mirchi", "curl", "murda", "bokadya", "मिरची", "चुरडा", "मुरडा", "बोकड्या", "pegasus", "oberon", "benevia"]
  },
  {
    id: "kb-06",
    crop: "General",
    category: "nutrient_deficiency",
    diseaseOrIssue: "Nitrogen & Micronutrient Yellowing (Chlorosis)",
    aliases: ["पाने पिवळी पडणे", "पोषक तत्वांची कमतरता", "chlorosis", "yellow leaves", "micronutrient"],
    symptoms: [
      "General pale yellowing of older lower leaves (Nitrogen deficiency)",
      "Interveinal yellowing of young top leaves with green veins (Iron / Zinc deficiency)",
      "Slow growth and poor vigor"
    ],
    organicRemedies: [
      "Drench Jeevamrutha @ 200 Liters per acre with irrigation water",
      "Foliar spray of Vermiwash (50ml/L) or Panchagavya (30ml/L)",
      "Apply enriched Farm Yard Manure (FYM) around root zones"
    ],
    chemicalRemedies: [
      "Foliar spray of 19:19:19 (NPK) @ 5.0 g/L water",
      "Chelated Micronutrient Grade-II mixture (Zinc, Iron, Boron) @ 2.0 g/L",
      "Urea foliar spray @ 10-15 g/L for rapid nitrogen recovery"
    ],
    preventiveMeasures: [
      "Perform regular Soil Health Card testing every 2 years",
      "Maintain soil pH between 6.5 and 7.5 for optimal micronutrient uptake"
    ],
    sprayWindowNotes: "Spray micronutrients in early morning before 10 AM for highest leaf stomatal intake.",
    marathiResponse: "पाने पिवळी पडत असल्यास: १९:१९:१९ विद्राव्य खत (५ ग्रॅम/लिटर) सोबत सूक्ष्म अन्नद्रव्य ग्रेड-२ (२ ग्रॅम/लिटर) फवारावे. सेंद्रिय पद्धतीने जिवामृत (२०० लिटर/एकर) द्यावे किंवा पंचगव्य (३० मिली/लिटर) फवारावे.",
    hindiResponse: "पत्तियां पीली पड़ने पर: 19:19:19 एनपीके (5 ग्राम/लीटर) और सूक्ष्म पोषक तत्व (2 ग्राम/लीटर) का छिड़काव करें। जैविक रूप से जीवामृत या वर्मीवॉश का उपयोग करें।",
    englishResponse: "For yellowing leaves / Chlorosis: Apply 19:19:19 soluble NPK @ 5g/L plus chelated micronutrient mixture @ 2g/L. Organically, drench Jeevamrutha @ 200L/acre.",
    keywords: ["yellow", "leaves", "chlorosis", "deficiency", "पिवळी", "पाने", "खत", "19:19:19", "npk", "jeevamrutha", "micronutrient"]
  },
  {
    id: "kb-07",
    crop: "Tomato",
    category: "fungal",
    diseaseOrIssue: "Early Blight (Alternaria solani)",
    aliases: ["लवकर येणारा करपा", "अर्ली ब्लाइट", "early blight", "target spot"],
    symptoms: [
      "Concentric target-board brown rings on older lower leaves",
      "Yellow halo surrounding dark brown lesions"
    ],
    organicRemedies: [
      "Spray cold-pressed Neem Oil (5ml/L) with liquid soap emulsifier",
      "Apply sour buttermilk spray (50ml/L) every 7 days"
    ],
    chemicalRemedies: [
      "Azoxystrobin 23% SC @ 1.0 ml/L water",
      "Chlorothalonil 75% WP @ 2.0 g/L water"
    ],
    preventiveMeasures: [
      "Prune bottom 12 inches of foliage touching wet soil",
      "Mulch beds to prevent soil spore splash"
    ],
    sprayWindowNotes: "Spray in calm morning air after pruning infected lower leaves.",
    marathiResponse: "टोमॅटोच्या लवकर येणाऱ्या करप्यासाठी (Early Blight): खालील रोगट पाने काढून टाका व अ‍ॅझोक्सिस्ट्रोबिन (१ मिली/लिटर) किंवा क्लोरोथॅलोनिल (२ ग्रॅम/लिटर) फवारावे. सेंद्रिय उपायासाठी आंबट ताक (५० मिली/लिटर) किंवा कडुनिंब तेल फवारावे.",
    hindiResponse: "टमाटर के अर्ली ब्लाइट (अगेती झुलसा) के लिए: निचली संक्रमित पत्तियां हटाएं और एज़ोक्सिस्ट्रोबिन (1 मिली/लीटर) या क्लोरोथालोनिल (2 ग्राम/लीटर) का छिड़काव करें।",
    englishResponse: "For Tomato Early Blight: Prune lower leaves and spray Azoxystrobin 23% SC @ 1ml/L or Chlorothalonil 75% WP @ 2g/L. Organically, spray Neem oil (5ml/L) or sour buttermilk (50ml/L).",
    keywords: ["tomato", "early", "blight", "concentric", "rings", "azoxystrobin", "chlorothalonil", "अगेती", "अर्ली"]
  },
  {
    id: "kb-08",
    crop: "Rice",
    category: "fungal",
    diseaseOrIssue: "Rice Blast (Magnaporthe oryzae)",
    aliases: ["भात करपा", "धान का झोंका रोग", "rice blast", "neck blast", "leaf blast"],
    symptoms: [
      "Spindle-shaped spots with grey center and brown margins on paddy leaves",
      "Blackening of panicle neck causing chaffy grains"
    ],
    organicRemedies: [
      "Spray Pseudomonas fluorescens @ 5 g/L at tillering and panicle initiation",
      "Avoid excess nitrogen top-dressing"
    ],
    chemicalRemedies: [
      "Tricyclazole 75% WP (Beam) @ 0.6 g/L water",
      "Isoprothiolane 40% EC @ 1.5 ml/L water"
    ],
    preventiveMeasures: [
      "Seed treatment with Tricyclazole @ 2g/kg seed",
      "Maintain balanced potassium fertilization"
    ],
    sprayWindowNotes: "Spray Tricyclazole before panicle emergence for neck blast protection.",
    marathiResponse: "भातावरील करप्यासाठी (Rice Blast): ट्रायसायक्लाझोल ७५% WP (०.६ ग्रॅम/लिटर) फवारावे आणि नत्र खताचा अतिरिक्त वापर टाळावा. सेंद्रिय उपायासाठी सुडोमोनास (५ ग्रॅम/लिटर) वापरावे.",
    hindiResponse: "धान के झोंका (ब्लास्ट) रोग के लिए: ट्राइसाइक्लाज़ोल 75% WP (0.6 ग्राम/लीटर) का छिड़काव करें और यूरिया की अधिक मात्रा न डालें।",
    englishResponse: "For Rice Blast: Spray Tricyclazole 75% WP @ 0.6g/L or Isoprothiolane 40% EC @ 1.5ml/L. Organically, apply Pseudomonas fluorescens @ 5g/L and avoid excess nitrogen.",
    keywords: ["rice", "paddy", "blast", "bhat", "dhan", "भात", "धान", "झोंका", "tricyclazole"]
  },
  {
    id: "kb-09",
    crop: "Cotton",
    category: "pest",
    diseaseOrIssue: "Pink Bollworm (Pectinophora gossypiella)",
    aliases: ["गुलाबी बोंडअळी", "गुलाबी सुंडी", "bollworm", "cotton pest"],
    symptoms: [
      "Rosette flowers and entry holes in developing cotton bolls",
      "Pink larvae feeding inside seeds and staining lint"
    ],
    organicRemedies: [
      "Install 5 pheromone traps per acre for mass trapping",
      "Release Trichogramma bactrae egg cards and spray Neem Seed Kernel Extract (5%)"
    ],
    chemicalRemedies: [
      "Profenofos 50% EC @ 2.0 ml/L or Emamectin Benzoate 5% SG @ 0.4 g/L",
      "Thiodicarb 75% WP @ 2.0 g/L during boll formation"
    ],
    preventiveMeasures: [
      "Terminate crop cleanly without extending ratoon bolls",
      "Destroy crop residues immediately after final picking"
    ],
    sprayWindowNotes: "Target larvae before they enter the boll (evening spray recommended).",
    marathiResponse: "कापसावरील गुलाबी बोंडअळीसाठी: एकरी ५ कामगंध सापळे (Pheromone Traps) लावा आणि इमामेक्टिन बेंझोएट (०.४ ग्रॅम/लिटर) किंवा प्रोफेनोफॉस (२ मिली/लिटर) फवारावे.",
    hindiResponse: "कपास की गुलाबी सुंडी (बॉलवर्म) के लिए: प्रति एकड़ 5 फेरोमोन ट्रैप लगाएं तथा इमामेक्टिन बेंजोएट (0.4 ग्राम/लीटर) या प्रोफेनोफोस (2 मिली/लीटर) का छिड़काव करें।",
    englishResponse: "For Cotton Pink Bollworm: Install 5 pheromone traps/acre and spray Emamectin Benzoate 5% SG @ 0.4g/L or Profenofos 50% EC @ 2ml/L. Organically, spray 5% NSKE.",
    keywords: ["cotton", "kapus", "bollworm", "pink", "कापूस", "बोंडअळी", "कपास", "सुंडी", "emamectin", "pheromone"]
  },
  {
    id: "kb-10",
    crop: "Soybean",
    category: "pest",
    diseaseOrIssue: "Soybean Girdle Beetle & Aphids / Jassids",
    aliases: ["सोयाबीन चक्री भुंगा", "मावा", "तुडतुडे", "soybean beetle", "soybean pest"],
    symptoms: [
      "Two parallel girdle rings cut around stem/petiole causing drooping top leaves",
      "Curling and yellowing from sap-sucking aphids"
    ],
    organicRemedies: [
      "Install 10 yellow sticky traps/acre and bird perches",
      "Spray Neem oil (5ml/L) or Beauveria bassiana (5g/L)"
    ],
    chemicalRemedies: [
      "Chlorantraniliprole 18.5% SC (Coragen) @ 0.3 ml/L",
      "Thiamethoxam 12.6% + Lambda-cyhalothrin 9.5% ZC @ 0.25 ml/L"
    ],
    preventiveMeasures: [
      "Remove and destroy girdled drooping stems early",
      "Deep summer ploughing to expose pupae"
    ],
    sprayWindowNotes: "Spray in late afternoon avoiding pollination hours.",
    marathiResponse: "सोयाबीनवरील चक्री भुंगा व मावा नियंत्रणासाठी: कोराजेन (०.३ मिली/लिटर) किंवा अलिका (०.२५ मिली/लिटर) फवारावे. जैविक नियंत्रणासाठी बिव्हेरिया बॅसियाना (५ ग्रॅम/लिटर) आणि पिवळे चिकट सापळे वापरावेत.",
    hindiResponse: "सोयाबीन में चक्र भृंग व माहू के लिए: क्लोरैंट्रानिलिप्रोल (0.3 मिली/लीटर) का छिड़काव करें। जैविक नियंत्रण हेतु ब्यूवेरिया बैसियाना (5 ग्राम/लीटर) व पीले स्टिकी ट्रैप लगाएं।",
    englishResponse: "For Soybean Girdle Beetle & Aphids: Spray Chlorantraniliprole 18.5% SC @ 0.3ml/L or Thiamethoxam + Lambda-cyhalothrin @ 0.25ml/L. Organically, spray Beauveria bassiana @ 5g/L.",
    keywords: ["soybean", "soya", "beetle", "girdle", "aphids", "सोयाबीन", "चक्री", "भुंगा", "मावा", "coragen"]
  },
  {
    id: "kb-11",
    crop: "Grapes",
    category: "fungal",
    diseaseOrIssue: "Grape Downy Mildew (Plasmopara viticola)",
    aliases: ["द्राक्ष केवडा", "डाउनी मिल्ड्यू", "downy mildew", "grapes"],
    symptoms: [
      "Pale yellow oily spots on upper leaf surface",
      "White downy cotton-like fungal growth on leaf underside"
    ],
    organicRemedies: [
      "Spray Potassium bicarbonate (5g/L) or Trichoderma harzianum (5g/L)",
      "Improve canopy pruning for sunlight penetration"
    ],
    chemicalRemedies: [
      "Dimethomorph 50% WP @ 1.0 g/L + Mancozeb 75% WP @ 2.0 g/L",
      "Fosetyl-Al 80% WP @ 2.0 g/L or Bordeaux mixture (1%)"
    ],
    preventiveMeasures: [
      "Avoid dense canopy after October pruning",
      "Trigger preventive sprays immediately after unseasonal rain"
    ],
    sprayWindowNotes: "Direct nozzle toward leaf underside where downy spores form.",
    marathiResponse: "द्राक्षावरील केवडा (Downy Mildew) रोगासाठी: डायमेथोमॉर्फ (१ ग्रॅम/लिटर) + मॅन्कोझेब (२ ग्रॅम/लिटर) किंवा १% बोर्डो मिश्रण फवारावे. पानांच्या खालच्या बाजूने फवारणी करावी.",
    hindiResponse: "अंगूर के डाउनी मिल्ड्यू रोग के लिए: डाइमेथोमॉर्फ (1 ग्राम/लीटर) + मैंकोजेब (2 ग्राम/लीटर) या 1% बोर्डो मिश्रण पत्तियों की निचली सतह पर छिड़कें।",
    englishResponse: "For Grape Downy Mildew: Spray Dimethomorph 50% WP (1g/L) + Mancozeb (2g/L) or 1% Bordeaux mixture targeting leaf undersides.",
    keywords: ["grapes", "grape", "downy", "mildew", "kevda", "द्राक्ष", "केवडा", "अंगूर", "dimethomorph", "bordeaux"]
  },
  {
    id: "kb-12",
    crop: "Sugarcane",
    category: "fungal",
    diseaseOrIssue: "Sugarcane Red Rot (Colletotrichum falcatum)",
    aliases: ["ऊस लाल कुजवा", "गन्ने का लाल सड़न", "red rot", "sugarcane"],
    symptoms: [
      "Yellowing and drying of 3rd/4th spindle leaves",
      "Splitting cane lengthwise reveals red pith with white transverse bands and sour alcoholic odor"
    ],
    organicRemedies: [
      "Setts treatment with Trichoderma viride slurry (10g/L) before planting",
      "Rogue out and burn infected clumps immediately"
    ],
    chemicalRemedies: [
      "Carbendazim 50% WP @ 2.0 g/L sett dip for 15 minutes",
      "Thiophanate Methyl 70% WP @ 1.5 g/L root drench around adjacent healthy clumps"
    ],
    preventiveMeasures: [
      "Never use setts from red-rot affected fields",
      "Avoid water stagnation and follow crop rotation with paddy/legumes"
    ],
    sprayWindowNotes: "Red rot spreads via irrigation water; isolate affected rows before irrigating.",
    marathiResponse: "उसाच्या लाल कुजवा (Red Rot) रोगासाठी: रोगट बेटे मुळासकट काढून नष्ट करावीत. शेजारील निरोगी बेटांवर थायोफिनेट मिथाईल (१.५ ग्रॅम/लिटर) किंवा कार्बेन्डाझिम (२ ग्रॅम/लिटर) आळवणी करावी.",
    hindiResponse: "गन्ने के लाल सड़न (Red Rot) रोग के लिए: संक्रमित थानों को जड़ सहित उखाड़कर नष्ट करें और आसपास कार्बेन्डाजिम (2 ग्राम/लीटर) या थायोफिनेट मिथाइल (1.5 ग्राम/लीटर) की ड्रेचिंग करें।",
    englishResponse: "For Sugarcane Red Rot: Uproot and burn infected clumps immediately, isolate irrigation flow, and drench adjacent healthy clumps with Carbendazim 50% WP @ 2g/L or Thiophanate Methyl @ 1.5g/L.",
    keywords: ["sugarcane", "cane", "red", "rot", "oos", "ऊस", "गन्ना", "लाल", "सड़न", "carbendazim"]
  },
  {
    id: "kb-13",
    crop: "Potato",
    category: "fungal",
    diseaseOrIssue: "Potato Late Blight & Black Scurf",
    aliases: ["बटाटा करपा", "आलू का झुलसा", "potato blight"],
    symptoms: [
      "Water-soaked purplish-black lesions on potato leaflets spreading rapidly in fog/dew",
      "Tuber rot with granular reddish-brown discoloration under skin"
    ],
    organicRemedies: [
      "Spray Trichoderma viride @ 5g/L and earth up ridges properly to shield tubers",
      "Use disease-free certified seed tubers"
    ],
    chemicalRemedies: [
      "Cymoxanil 8% + Mancozeb 64% WP @ 2.5 g/L",
      "Chlorothalonil 75% WP @ 2.0 g/L at 7-day intervals during foggy weather"
    ],
    preventiveMeasures: [
      "Dehaulm (cut vines) 10 days before harvest if blight appears",
      "Avoid high humidity evening irrigation"
    ],
    sprayWindowNotes: "Spray preventively during winter fog or cloudy mornings.",
    marathiResponse: "बटाट्यावरील करप्यासाठी: सायमोक्सॅनिल + मॅन्कोझेब (२.५ ग्रॅम/लिटर) किंवा क्लोरोथॅलोनिल (२ ग्रॅम/लिटर) फवारणी करावी आणि कंद झाकण्यासाठी भरणी करावी.",
    hindiResponse: "आलू के झुलसा रोग के लिए: साइमोक्सानिल + मैंकोजेब (2.5 ग्राम/लीटर) या क्लोरोथालोनिल (2 ग्राम/लीटर) का 7 दिन के अंतराल पर छिड़काव करें।",
    englishResponse: "For Potato Late Blight: Spray Cymoxanil + Mancozeb @ 2.5g/L or Chlorothalonil 75% WP @ 2g/L and keep ridges well-earthed up.",
    keywords: ["potato", "batata", "aalu", "blight", "बटाटा", "आलू", "झुलसा", "करपा", "cymoxanil"]
  },
  {
    id: "kb-14",
    crop: "General",
    category: "fungal",
    diseaseOrIssue: "Powdery Mildew (White Powder Disease)",
    aliases: ["भुरी रोग", "सफेद चूर्णी रोग", "powdery mildew", "bhuri"],
    symptoms: [
      "White talcum-like powdery fungal coating on upper leaf surfaces and buds",
      "Leaves curl, turn yellow, and drop prematurely"
    ],
    organicRemedies: [
      "Spray baking soda (Potassium/Sodium bicarbonate) @ 5g/L with mild soap",
      "Apply diluted cow milk whey (1:9 milk to water) in morning sunlight"
    ],
    chemicalRemedies: [
      "Wettable Sulfur 80% WP @ 3.0 g/L water",
      "Hexaconazole 5% EC @ 1.0 ml/L or Myclobutanil 10% WP @ 0.5 g/L"
    ],
    preventiveMeasures: [
      "Avoid excessive nitrogen fertilizer",
      "Ensure adequate sunlight and spacing"
    ],
    sprayWindowNotes: "Do not spray sulfur when daytime temperatures exceed 35°C to avoid leaf scorch.",
    marathiResponse: "भुरी रोगासाठी (Powdery Mildew): पाण्यात विरघळणारे गंधक ८०% WP (३ ग्रॅम/लिटर) किंवा हेक्झाकोनॅझोल (१ मिली/लिटर) सकाळच्या वेळी फवारावे. सेंद्रिय उपायासाठी बेकिंग सोडा (५ ग्रॅम/लिटर) किंवा ताक वापरावे.",
    hindiResponse: "चूर्णी फफूंद (पाउडरी मिल्ड्यू) के लिए: घुलनशील गंधक 80% WP (3 ग्राम/लीटर) या हेक्साकोनाजोल (1 मिली/लीटर) का सुबह छिड़काव करें।",
    englishResponse: "For Powdery Mildew: Spray Wettable Sulfur 80% WP @ 3g/L (when temp < 35°C) or Hexaconazole 5% EC @ 1ml/L. Organically, spray potassium bicarbonate @ 5g/L.",
    keywords: ["powdery", "mildew", "bhuri", "white", "powder", "भुरी", "सफेद", "चूर्णी", "sulfur", "hexaconazole"]
  }
];

function buildLocalizedRecordText(record: AgronomicRecord, language: string): string {
  if (language === "Marathi") return record.marathiResponse;
  if (language === "Hindi") return record.hindiResponse;
  if (language === "English") return record.englishResponse;
  if (record.regionalResponses && record.regionalResponses[language]) {
    return record.regionalResponses[language];
  }

  const prefixes: Record<string, string> = {
    Tamil: `[தமிழ் வழிகாட்டி · ${record.crop} — ${record.diseaseOrIssue}]`,
    Telugu: `[తెలుగు సలహా · ${record.crop} — ${record.diseaseOrIssue}]`,
    Kannada: `[ಕನ್ನಡ ಸಲಹೆ · ${record.crop} — ${record.diseaseOrIssue}]`,
    Gujarati: `[ગુજરાતી સલાહ · ${record.crop} — ${record.diseaseOrIssue}]`,
    Bengali: `[বাংলা পরামর্শ · ${record.crop} — ${record.diseaseOrIssue}]`,
    Punjabi: `[ਪੰਜਾਬੀ ਸਲਾਹ · ${record.crop} — ${record.diseaseOrIssue}]`,
  };
  const header = prefixes[language] || `[${language} Advisory · ${record.crop}]`;
  return `${header} Chemical: ${record.chemicalRemedies[0]}. Organic: ${record.organicRemedies[0]}. ${record.sprayWindowNotes}`;
}

// Hybrid BM25 + Cosine Vector Semantic Search Engine
export class RAGEngine {
  private corpus: AgronomicRecord[];
  private idfMap: Map<string, number>;
  private docTokensList: string[][];
  private docVectors: number[][];

  constructor() {
    this.corpus = ICAR_KNOWLEDGE_CORPUS;
    this.docTokensList = this.corpus.map(r =>
      this.tokenize([r.crop, r.diseaseOrIssue, ...r.aliases, ...r.keywords, ...r.symptoms].join(" "))
    );
    this.idfMap = this.computeIdf(this.docTokensList);
    this.docVectors = this.corpus.map(r =>
      embedTextLocal([r.crop, r.diseaseOrIssue, ...r.aliases, ...r.keywords, ...r.symptoms].join(" "))
    );
  }

  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .split(/\s+/)
      .filter(t => t.length > 1);
  }

  private computeIdf(docs: string[][]): Map<string, number> {
    const N = docs.length;
    const df = new Map<string, number>();
    for (const tokens of docs) {
      const unique = new Set(tokens);
      for (const t of unique) {
        df.set(t, (df.get(t) || 0) + 1);
      }
    }
    const idf = new Map<string, number>();
    for (const [term, count] of df.entries()) {
      idf.set(term, Math.log(1 + (N - count + 0.5) / (count + 0.5)));
    }
    return idf;
  }

  public query(userQuery: string, language: string = "Marathi"): {
    bestMatch: AgronomicRecord | null;
    confidence: number;
    response: string;
    retrievedChunks: AgronomicRecord[];
    isLocalRag: boolean;
  } {
    const queryTokens = this.tokenize(userQuery);
    if (queryTokens.length === 0) {
      return {
        bestMatch: null,
        confidence: 0,
        response: "कृपया तुमचा शेतीविषयक प्रश्न सविस्तर विचारा.",
        retrievedChunks: [],
        isLocalRag: false
      };
    }

    const queryVec = embedTextLocal(userQuery);
    const avgDocLen =
      this.docTokensList.reduce((acc, d) => acc + d.length, 0) / Math.max(1, this.docTokensList.length);
    const k1 = 1.5;
    const b = 0.75;

    const scoredCorpus = this.corpus.map((record, idx) => {
      const docTokens = this.docTokensList[idx];
      const docLen = docTokens.length;
      const tfMap = new Map<string, number>();
      for (const dt of docTokens) {
        tfMap.set(dt, (tfMap.get(dt) || 0) + 1);
      }

      let bm25Score = 0;
      let keywordBonus = 0;

      for (const qTok of queryTokens) {
        // Exact + prefix/substring term frequency in document
        let tf = tfMap.get(qTok) || 0;
        if (tf === 0) {
          for (const [dt, cnt] of tfMap.entries()) {
            if (dt.includes(qTok) || (qTok.length >= 4 && qTok.includes(dt))) {
              tf += cnt * 0.65;
            }
          }
        }

        if (tf > 0) {
          const idf = this.idfMap.get(qTok) || 1.2;
          const numerator = tf * (k1 + 1);
          const denominator = tf + k1 * (1 - b + b * (docLen / avgDocLen));
          bm25Score += idf * (numerator / denominator);
        }

        if (record.aliases.some(a => a.toLowerCase().includes(qTok))) {
          keywordBonus += 1.4;
        }
        if (record.keywords.some(k => k.toLowerCase().includes(qTok))) {
          keywordBonus += 1.0;
        }
      }

      const rawCombined = bm25Score + keywordBonus;
      const bm25Normalized = rawCombined / Math.max(1.2, queryTokens.length * 1.65);
      const vectorCosine = cosineSimilarity(queryVec, this.docVectors[idx]);
      const hybridScore = bm25Normalized * 0.75 + vectorCosine * 0.55;
      const confidence = Math.min(0.98, Number(Math.max(bm25Normalized, hybridScore).toFixed(2)));

      return { record, confidence };
    });

    scoredCorpus.sort((a, b) => b.confidence - a.confidence);

    const top = scoredCorpus[0];
    const topChunks = scoredCorpus.slice(0, 3).map(s => s.record);

    if (top && top.confidence >= 0.65) {
      return {
        bestMatch: top.record,
        confidence: top.confidence,
        response: buildLocalizedRecordText(top.record, language),
        retrievedChunks: topChunks,
        isLocalRag: true
      };
    }

    return {
      bestMatch: top ? top.record : null,
      confidence: top ? top.confidence : 0,
      response: "",
      retrievedChunks: topChunks,
      isLocalRag: false
    };
  }
}

export const ragEngine = new RAGEngine();
