export interface LocalizedString {
  en: string;
  te: string;
  hi: string;
}

export interface CategoryDefinition {
  id: string;
  label: LocalizedString;
  description: LocalizedString;
}

export interface InterestTagDefinition {
  id: string;
  categoryId: string;
  label: LocalizedString;
}

export interface MoodDefinition {
  id: string;
  label: LocalizedString;
}

export interface LocalitySeed {
  id: string;
  cityId: string;
  name: string;
  areaType: "neighborhood" | "landmark" | "hub";
  provenanceNote: string;
}

export const SUPPORTED_CITIES = [
  {
    id: "hyd",
    name: "Hyderabad",
    country: "IN",
    timezone: "Asia/Kolkata",
    defaultCurrency: "INR",
    displayNames: {
      en: "Hyderabad",
      te: "హైదరాబాద్",
    },
    active: true,
  },
] as const;

export const HYDERABAD_LOCALITIES: LocalitySeed[] = [
  {
    id: "loc_gachibowli",
    cityId: "hyd",
    name: "Gachibowli",
    areaType: "neighborhood",
    provenanceNote: "Core Hyderabad launch area label",
  },
  {
    id: "loc_jubilee_hills",
    cityId: "hyd",
    name: "Jubilee Hills",
    areaType: "neighborhood",
    provenanceNote: "Core Hyderabad launch area label",
  },
  {
    id: "loc_banjara_hills",
    cityId: "hyd",
    name: "Banjara Hills",
    areaType: "neighborhood",
    provenanceNote: "Core Hyderabad launch area label",
  },
  {
    id: "loc_madhapur",
    cityId: "hyd",
    name: "Madhapur / HITEC City",
    areaType: "neighborhood",
    provenanceNote: "Core Hyderabad launch area label",
  },
  {
    id: "loc_kondapur",
    cityId: "hyd",
    name: "Kondapur",
    areaType: "neighborhood",
    provenanceNote: "Core Hyderabad launch area label",
  },
  {
    id: "loc_tank_bund",
    cityId: "hyd",
    name: "Tank Bund / Hussain Sagar",
    areaType: "landmark",
    provenanceNote: "Core Hyderabad landmark label",
  },
  {
    id: "loc_old_city",
    cityId: "hyd",
    name: "Charminar / Old City",
    areaType: "landmark",
    provenanceNote: "Core Hyderabad heritage hub label",
  },
  {
    id: "loc_secunderabad",
    cityId: "hyd",
    name: "Secunderabad",
    areaType: "hub",
    provenanceNote: "Core Hyderabad transit/neighborhood hub",
  },
  {
    id: "loc_sainikpuri",
    cityId: "hyd",
    name: "Sainikpuri",
    areaType: "neighborhood",
    provenanceNote: "Core Hyderabad launch area label",
  },
  {
    id: "loc_begumpet",
    cityId: "hyd",
    name: "Begumpet",
    areaType: "neighborhood",
    provenanceNote: "Core Hyderabad launch area label",
  },
];

export const ACTIVITY_CATEGORIES: CategoryDefinition[] = [
  {
    id: "outdoors",
    label: { en: "Outdoors", te: "బయట ప్రదేశాలు", hi: "बाहर घूमना" },
    description: {
      en: "Parks, lake walks, viewpoints, and nature trails",
      te: "పార్కులు, చెరువు నడకలు, ప్రకృతి దారులు",
      hi: "पार्क, झील किनारे सैर, व्यूपॉइंट और प्रकृति पथ",
    },
  },
  {
    id: "arts_making",
    label: { en: "Arts & workshops", te: "కళలు & వర్క్‌షాప్‌లు", hi: "कला और वर्कशॉप" },
    description: {
      en: "Pottery, crafts, galleries, and museums",
      te: "కుండల తయారీ, హస్తకళలు, గ్యాలరీలు, మ్యూజియంలు",
      hi: "मिट्टी के बर्तन, हस्तकला, गैलरी और संग्रहालय",
    },
  },
  {
    id: "live_culture",
    label: { en: "Live culture", te: "ప్రదర్శన కళలు", hi: "लाइव कल्चर" },
    description: {
      en: "Theatre, acoustic music, comedy, and screenings",
      te: "నాటకాలు, సంగీతం, కామెడీ, ప్రదర్శనలు",
      hi: "थिएटर, संगीत, कॉमेडी और स्क्रीनिंग",
    },
  },
  {
    id: "play_movement",
    label: { en: "Games & movement", te: "ఆటలు & క్రీడలు", hi: "खेल और मस्ती" },
    description: {
      en: "Board games, bowling, climbing, skating, and sports",
      te: "బోర్డ్ గేమ్స్, బౌలింగ్, క్లైంబింగ్, క్రీడలు",
      hi: "बोर्ड गेम, बॉलिंग, क्लाइंबिंग, स्केटिंग और खेल",
    },
  },
  {
    id: "heritage",
    label: { en: "Heritage", te: "వారసత్వం", hi: "विरासत" },
    description: {
      en: "Monuments, guided walks, and local history",
      te: "చారిత్రక కట్టడాలు, హెరిటేజ్ నడకలు",
      hi: "स्मारक, गाइडेड वॉक और स्थानीय इतिहास",
    },
  },
  {
    id: "food_drink",
    label: { en: "Food & cafés", te: "ఆహారం & కేఫ్‌లు", hi: "खाना और कैफ़े" },
    description: {
      en: "Irani chai, bakeries, local eats, and hangout cafés",
      te: "ఇరానీ చాయ్, బేకరీలు, స్థానిక రుచులు",
      hi: "ईरानी चाय, बेकरी, लोकल खाना और कैफ़े",
    },
  },
  {
    id: "quiet_places",
    label: { en: "Quiet places", te: "ప్రశాంత ప్రదేశాలు", hi: "शांत जगहें" },
    description: {
      en: "Bookstores, reading corners, and calm public spaces",
      te: "పుస్తక దుకాణాలు, ప్రశాంతమైన ప్రదేశాలు",
      hi: "किताबों की दुकानें, पढ़ने के कोने और शांत जगहें",
    },
  },
];

export const INTEREST_TAGS: InterestTagDefinition[] = [
  { id: "tag_walks", categoryId: "outdoors", label: { en: "Lake & park walks", te: "పార్క్ నడకలు", hi: "झील और पार्क की सैर" } },
  { id: "tag_sunrise_view", categoryId: "outdoors", label: { en: "Scenic viewpoints", te: "వ్యూపాయింట్లు", hi: "सुंदर नज़ारे" } },
  { id: "tag_easy_hike", categoryId: "outdoors", label: { en: "Easy trails & hills", te: "తేలికపాటి ట్రెక్కింగ్", hi: "आसान रास्ते और पहाड़ियाँ" } },
  { id: "tag_pottery_craft", categoryId: "arts_making", label: { en: "Hands-on crafts", te: "చేతివృత్తులు", hi: "हाथ से हस्तकला" } },
  { id: "tag_museums", categoryId: "arts_making", label: { en: "Museums & galleries", te: "మ్యూజియంలు", hi: "संग्रहालय और गैलरी" } },
  { id: "tag_theatre", categoryId: "live_culture", label: { en: "Theatre & indie shows", te: "నాటకాలు", hi: "थिएटर और इंडी शो" } },
  { id: "tag_live_music", categoryId: "live_culture", label: { en: "Live music & open mic", te: "లైవ్ సంగీతం", hi: "लाइव संगीत और ओपन माइक" } },
  { id: "tag_board_games", categoryId: "play_movement", label: { en: "Board games & quizzes", te: "బోర్డ్ గేమ్స్", hi: "बोर्ड गेम और क्विज़" } },
  { id: "tag_active_play", categoryId: "play_movement", label: { en: "Bowling, climbing & sports", te: "క్రీడలు", hi: "बॉलिंग, क्लाइंबिंग और खेल" } },
  { id: "tag_monuments", categoryId: "heritage", label: { en: "Forts & monuments", te: "కోటలు & కట్టడాలు", hi: "किले और स्मारक" } },
  { id: "tag_heritage_walk", categoryId: "heritage", label: { en: "Guided history walks", te: "చరిత్ర నడకలు", hi: "इतिहास की गाइडेड सैर" } },
  { id: "tag_chai_bakery", categoryId: "food_drink", label: { en: "Chai & local bakeries", te: "చాయ్ & బేకరీలు", hi: "चाय और लोकल बेकरी" } },
  { id: "tag_casual_cafes", categoryId: "food_drink", label: { en: "Casual hangout cafés", te: "కేఫ్‌లు", hi: "आरामदेह कैफ़े" } },
  { id: "tag_bookstores", categoryId: "quiet_places", label: { en: "Indie bookstores", te: "పుస్తక దుకాణాలు", hi: "इंडी किताबों की दुकानें" } },
  { id: "tag_quiet_gardens", categoryId: "quiet_places", label: { en: "Quiet gardens", te: "ప్రశాంత ఉద్యానాలు", hi: "शांत बगीचे" } },
];

export const MOOD_OPTIONS: MoodDefinition[] = [
  { id: "chill", label: { en: "Chill", te: "ప్రశాంతం", hi: "आराम से" } },
  { id: "curious", label: { en: "Curious", te: "ఆసక్తికరం", hi: "जिज्ञासु" } },
  { id: "adventurous", label: { en: "A little adventurous", te: "కొంచెం సాహసం", hi: "थोड़ा रोमांच" } },
  { id: "high_energy", label: { en: "High-energy", te: "ఉత్సాహం", hi: "जोश भरा" } },
  { id: "social", label: { en: "Social", te: "స్నేహపూర్వకం", hi: "मिलनसार" } },
];

export const AVOID_TAGS = [
  { id: "avoid_crowds", label: { en: "Heavy crowds", te: "అధిక రద్దీ", hi: "भारी भीड़" } },
  { id: "avoid_sun", label: { en: "Midday outdoor heat", te: "ఎండ", hi: "दोपहर की धूप" } },
  { id: "avoid_loud", label: { en: "Very loud venues", te: "భారీ శబ్దం", hi: "बहुत शोर वाली जगहें" } },
  { id: "avoid_booking", label: { en: "Advance booking required", te: "ముందస్తు బుకింగ్", hi: "पहले से बुकिंग ज़रूरी" } },
] as const;
