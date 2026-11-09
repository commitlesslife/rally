export interface LocalizedString {
  en: string;
  te: string;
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
    label: { en: "Outdoors", te: "బయట ప్రదేశాలు" },
    description: {
      en: "Parks, lake walks, viewpoints, and nature trails",
      te: "పార్కులు, చెరువు నడకలు, ప్రకృతి దారులు",
    },
  },
  {
    id: "arts_making",
    label: { en: "Arts & workshops", te: "కళలు & వర్క్‌షాప్‌లు" },
    description: {
      en: "Pottery, crafts, galleries, and museums",
      te: "కుండల తయారీ, హస్తకళలు, గ్యాలరీలు, మ్యూజియంలు",
    },
  },
  {
    id: "live_culture",
    label: { en: "Live culture", te: "ప్రదర్శన కళలు" },
    description: {
      en: "Theatre, acoustic music, comedy, and screenings",
      te: "నాటకాలు, సంగీతం, కామెడీ, ప్రదర్శనలు",
    },
  },
  {
    id: "play_movement",
    label: { en: "Games & movement", te: "ఆటలు & క్రీడలు" },
    description: {
      en: "Board games, bowling, climbing, skating, and sports",
      te: "బోర్డ్ గేమ్స్, బౌలింగ్, క్లైంబింగ్, క్రీడలు",
    },
  },
  {
    id: "heritage",
    label: { en: "Heritage", te: "వారసత్వం" },
    description: {
      en: "Monuments, guided walks, and local history",
      te: "చారిత్రక కట్టడాలు, హెరిటేజ్ నడకలు",
    },
  },
  {
    id: "food_drink",
    label: { en: "Food & cafés", te: "ఆహారం & కేఫ్‌లు" },
    description: {
      en: "Irani chai, bakeries, local eats, and hangout cafés",
      te: "ఇరానీ చాయ్, బేకరీలు, స్థానిక రుచులు",
    },
  },
  {
    id: "quiet_places",
    label: { en: "Quiet places", te: "ప్రశాంత ప్రదేశాలు" },
    description: {
      en: "Bookstores, reading corners, and calm public spaces",
      te: "పుస్తక దుకాణాలు, ప్రశాంతమైన ప్రదేశాలు",
    },
  },
];

export const INTEREST_TAGS: InterestTagDefinition[] = [
  { id: "tag_walks", categoryId: "outdoors", label: { en: "Lake & park walks", te: "పార్క్ నడకలు" } },
  { id: "tag_sunrise_view", categoryId: "outdoors", label: { en: "Scenic viewpoints", te: "వ్యూపాయింట్లు" } },
  { id: "tag_easy_hike", categoryId: "outdoors", label: { en: "Easy trails & hills", te: "తేలికపాటి ట్రెక్కింగ్" } },
  { id: "tag_pottery_craft", categoryId: "arts_making", label: { en: "Hands-on crafts", te: "చేతివృత్తులు" } },
  { id: "tag_museums", categoryId: "arts_making", label: { en: "Museums & galleries", te: "మ్యూజియంలు" } },
  { id: "tag_theatre", categoryId: "live_culture", label: { en: "Theatre & indie shows", te: "నాటకాలు" } },
  { id: "tag_live_music", categoryId: "live_culture", label: { en: "Live music & open mic", te: "లైవ్ సంగీతం" } },
  { id: "tag_board_games", categoryId: "play_movement", label: { en: "Board games & quizzes", te: "బోర్డ్ గేమ్స్" } },
  { id: "tag_active_play", categoryId: "play_movement", label: { en: "Bowling, climbing & sports", te: "క్రీడలు" } },
  { id: "tag_monuments", categoryId: "heritage", label: { en: "Forts & monuments", te: "కోటలు & కట్టడాలు" } },
  { id: "tag_heritage_walk", categoryId: "heritage", label: { en: "Guided history walks", te: "చరిత్ర నడకలు" } },
  { id: "tag_chai_bakery", categoryId: "food_drink", label: { en: "Chai & local bakeries", te: "చాయ్ & బేకరీలు" } },
  { id: "tag_casual_cafes", categoryId: "food_drink", label: { en: "Casual hangout cafés", te: "కేఫ్‌లు" } },
  { id: "tag_bookstores", categoryId: "quiet_places", label: { en: "Indie bookstores", te: "పుస్తక దుకాణాలు" } },
  { id: "tag_quiet_gardens", categoryId: "quiet_places", label: { en: "Quiet gardens", te: "ప్రశాంత ఉద్యానాలు" } },
];

export const MOOD_OPTIONS: MoodDefinition[] = [
  { id: "chill", label: { en: "Chill", te: "ప్రశాంతం" } },
  { id: "curious", label: { en: "Curious", te: "ఆసక్తికరం" } },
  { id: "adventurous", label: { en: "A little adventurous", te: "కొంచెం సాహసం" } },
  { id: "high_energy", label: { en: "High-energy", te: "ఉత్సాహం" } },
  { id: "social", label: { en: "Social", te: "స్నేహపూర్వకం" } },
];

export const AVOID_TAGS = [
  { id: "avoid_crowds", label: { en: "Heavy crowds", te: "అధిక రద్దీ" } },
  { id: "avoid_sun", label: { en: "Midday outdoor heat", te: "ఎండ" } },
  { id: "avoid_loud", label: { en: "Very loud venues", te: "భారీ శబ్దం" } },
  { id: "avoid_booking", label: { en: "Advance booking required", te: "ముందస్తు బుకింగ్" } },
] as const;
