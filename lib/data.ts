import type { User } from "./context";

export interface TreatmentDetail {
  organic: string[];
  chemical: string[];
  preventive: string[];
  severity: "High" | "Medium" | "Low" | "None";
  timeWindow: string;
}

export const DISEASE_KNOWLEDGE: Record<string, { crop: string; desc: string; treatments: TreatmentDetail }> = {
  "Late Blight": {
    crop: "Tomato",
    desc: "Caused by Phytophthora infestans. Rapidly spreads in humid weather causing brown-black water-soaked lesions.",
    treatments: {
      severity: "High",
      timeWindow: "Act within 24–48 hours",
      organic: [
        "Spray Panchagavya (30ml/L) or Jeevamrutha early morning.",
        "Apply Trichoderma viride bio-fungicide (5g/L water).",
        "Dust wood ash around plant base to reduce leaf humidity.",
        "Remove heavily infected leaves and burn outside farm."
      ],
      chemical: [
        "Apply Mancozeb 75% WP @ 2.0–2.5 g/L water immediately.",
        "Spray Metalaxyl-M + Mancozeb (Ridomil Gold) @ 2.5 g/L if severe.",
        "Spray Copper Oxychloride 50% WP @ 3.0 g/L after rainfall stops.",
        "Ensure complete canopy coverage using fine hollow cone nozzle."
      ],
      preventive: [
        "Avoid overhead sprinkler watering; use drip irrigation.",
        "Maintain 60cm row spacing for optimal air circulation."
      ]
    }
  },
  "Early Blight": {
    crop: "Tomato",
    desc: "Caused by Alternaria solani. Concentric target-board brown spots on older lower leaves.",
    treatments: {
      severity: "Medium",
      timeWindow: "Act within 3–4 days",
      organic: [
        "Spray pure cold-pressed Neem Oil (5ml/L) + mild liquid soap emulsion.",
        "Apply fermented buttermilk spray (50ml/L) every 7 days.",
        "Mulch around soil to prevent fungal spores from splashing up.",
        "Prune bottom 12 inches of foliage touching wet soil."
      ],
      chemical: [
        "Apply Chlorothalonil 75% WP @ 2g/L water.",
        "Spray Azoxystrobin 23% SC @ 1ml/L at first appearance of spots.",
        "Alternate fungicides every 10 days to prevent resistance."
      ],
      preventive: [
        "Practice 2-year crop rotation avoiding solanaceous crops.",
        "Stake plants upright to keep leaves dry."
      ]
    }
  },
  "Powdery Mildew": {
    crop: "Onion",
    desc: "Fungal white talcum-like powder patches on leaves causing yellowing and premature leaf drop.",
    treatments: {
      severity: "Medium",
      timeWindow: "Act within 5 days",
      organic: [
        "Spray baking soda (Potassium/Sodium Bicarbonate) solution @ 5g/L.",
        "Apply diluted milk whey spray (1 part milk to 9 parts water in sunlight).",
        "Spray garlic-chilli extract emulsion weekly."
      ],
      chemical: [
        "Apply Wettable Sulfur 80% WP @ 3g/L water.",
        "Spray Hexaconazole 5% EC @ 1ml/L during cool morning hours."
      ],
      preventive: [
        "Avoid excessive nitrogen fertilizers which create soft susceptible growth.",
        "Ensure full sunlight exposure across beds."
      ]
    }
  },
  "Healthy": {
    crop: "Tomato",
    desc: "No pathogens or nutritional deficiencies detected. Crop foliage and vigor are optimal.",
    treatments: {
      severity: "None",
      timeWindow: "Routine maintenance",
      organic: [
        "Apply vermicompost tea every 14 days to boost beneficial soil microbes.",
        "Spray seaweed extract (2ml/L) to strengthen plant immunity.",
        "Maintain balanced soil moisture with drip irrigation."
      ],
      chemical: [
        "No chemical fungicides needed at this stage.",
        "Maintain balanced 19:19:19 NPK foliar spray @ 4g/L during flowering."
      ],
      preventive: [
        "Scout field twice weekly for early pest/disease presence.",
        "Keep field borders free of alternate weed hosts."
      ]
    }
  }
};

export const DEMO_USERS: Record<string, User> = {
  farmer: {
    id: "f1", name: "Demo Farmer", email: "farmer@agriguard.in",
    role: "farmer", avatar: "DF", language: "hi",
    state: "Maharashtra", district: "Nashik",
    crops: ["Tomato", "Onion", "Wheat"],
  },
  expert: {
    id: "e1", name: "Demo Agronomist", email: "expert@agriguard.in",
    role: "expert", avatar: "DA", language: "en",
  },
  admin: {
    id: "a1", name: "Demo Admin", email: "admin@agriguard.in",
    role: "admin", avatar: "AD", language: "en",
  },
  buyer: {
    id: "b1", name: "Demo Buyer", email: "buyer@agriguard.in",
    role: "buyer", avatar: "DB", language: "en",
    state: "Maharashtra", district: "Nashik",
  },
  seller: {
    id: "s1", name: "Demo Seller", email: "seller@agriguard.in",
    role: "seller", avatar: "DS", language: "en",
    state: "Maharashtra", district: "Nashik",
    shopName: "Sahyadri Agri Inputs",
  },
};

