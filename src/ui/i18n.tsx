"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

/**
 * Lightweight UI translations: English, Telugu, Hindi.
 * The choice lives on the device (localStorage) and sets <html lang>.
 * Missing keys fall back to English, so a gap never shows a blank.
 * Place data (names, summaries) comes from the catalog and stays as written.
 */
export type Lang = "en" | "te" | "hi";
export const LANGS: Array<{ id: Lang; label: string }> = [
  { id: "en", label: "English" },
  { id: "te", label: "తెలుగు" },
  { id: "hi", label: "हिन्दी" },
];
const STORAGE_KEY = "rally_lang";

type Entry = { en: string; te?: string; hi?: string };

export const MESSAGES = {
  // Header menu
  "menu.open": { en: "More options", te: "మరిన్ని ఎంపికలు", hi: "और विकल्प" },
  "menu.language": { en: "Language", te: "భాష", hi: "भाषा" },

  // Common
  "common.next": { en: "Next ▶", te: "తర్వాత ▶", hi: "आगे ▶" },
  "common.back": { en: "◀◀ Back", te: "◀◀ వెనక్కి", hi: "◀◀ पीछे" },
  "common.cancel": { en: "Cancel", te: "రద్దు", hi: "रद्द करें" },
  "common.adult": {
    en: "I'm 18 or older. Rally is for adults only.",
    te: "నా వయసు 18 లేదా అంతకంటే ఎక్కువ. Rally పెద్దలకు మాత్రమే.",
    hi: "मेरी उम्र 18 या उससे ज़्यादा है। Rally सिर्फ़ वयस्कों के लिए है।",
  },
  "common.adultError": {
    en: "Rally is 18+. Please confirm.",
    te: "Rally 18+ వారికి మాత్రమే. దయచేసి నిర్ధారించండి.",
    hi: "Rally 18+ के लिए है। कृपया पुष्टि करें।",
  },

  // New mix: steps
  "new.track": { en: "Track {n}", te: "ట్రాక్ {n}", hi: "ट्रैक {n}" },
  "new.step0": { en: "Who's on this tape?", te: "ఈ టేప్‌లో ఎవరెవరు?", hi: "इस टेप पर कौन-कौन है?" },
  "new.step1": { en: "Where's it starting?", te: "ఎక్కడి నుంచి మొదలు?", hi: "शुरुआत कहाँ से?" },
  "new.step2": { en: "When does it drop?", te: "ఎప్పుడు?", hi: "कब?" },
  "new.step3": { en: "What's the budget?", te: "బడ్జెట్ ఎంత?", hi: "बजट कितना है?" },
  "new.step4": { en: "Your tracks", te: "మీ ట్రాక్‌లు", hi: "आपके ट्रैक" },
  "new.stepOf": { en: "Step {n} of {total}", te: "{total}లో {n}వ దశ", hi: "{total} में से चरण {n}" },
  "new.howMany": { en: "How many people, including you?", te: "మీతో కలిపి ఎంత మంది?", hi: "आपको मिलाकर कितने लोग?" },
  "new.fewer": { en: "Fewer people", te: "తక్కువ మంది", hi: "कम लोग" },
  "new.more": { en: "More people", te: "ఎక్కువ మంది", hi: "ज़्यादा लोग" },
  "new.solo": { en: "a solo mixtape. respect.", te: "ఒంటరి మిక్స్‌టేప్. సూపర్.", hi: "अकेले की मिक्सटेप. बढ़िया." },
  "new.callYou": { en: "What should your friends call you?", te: "మీ స్నేహితులు మిమ్మల్ని ఏమని పిలవాలి?", hi: "दोस्त आपको किस नाम से बुलाएँ?" },
  "new.inCity": { en: "In the city", te: "నగరంలోనే", hi: "शहर में" },
  "new.inCitySub": { en: "Side A · a few hours", te: "సైడ్ A · కొన్ని గంటలు", hi: "साइड A · कुछ घंटे" },
  "new.roadTrip": { en: "Road trip", te: "రోడ్ ట్రిప్", hi: "रोड ट्रिप" },
  "new.roadTripSub": { en: "Side B · out of town", te: "సైడ్ B · ఊరి బయట", hi: "साइड B · शहर से बाहर" },
  "new.startFrom": { en: "Where is everyone starting from?", te: "అందరూ ఎక్కడి నుంచి బయలుదేరుతున్నారు?", hi: "सब कहाँ से निकल रहे हैं?" },
  "new.gettingAround": { en: "Getting around by", te: "ఎలా వెళ్తారు", hi: "कैसे जाएँगे" },
  "new.maxTravel": { en: "Longest you'll travel", te: "ఎంత దూరం వరకు వెళ్తారు", hi: "ज़्यादा से ज़्यादा कितना सफ़र" },
  "new.minutes": { en: "{n} min", te: "{n} నిమి", hi: "{n} मिनट" },
  "new.today": { en: "Today", te: "ఈరోజు", hi: "आज" },
  "new.tomorrow": { en: "Tomorrow", te: "రేపు", hi: "कल" },
  "new.morning": { en: "Morning", te: "ఉదయం", hi: "सुबह" },
  "new.afternoon": { en: "Afternoon", te: "మధ్యాహ్నం", hi: "दोपहर" },
  "new.evening": { en: "Evening", te: "సాయంత్రం", hi: "शाम" },
  "new.night": { en: "Night", te: "రాత్రి", hi: "रात" },
  "new.from": { en: "from {t}", te: "{t} నుంచి", hi: "{t} से" },
  "new.howLong": { en: "How long have you got?", te: "మీ దగ్గర ఎంత సమయం ఉంది?", hi: "आपके पास कितना समय है?" },
  "new.hrs": { en: "{n} hrs", te: "{n} గంటలు", hi: "{n} घंटे" },
  "new.allDay": { en: "All day", te: "రోజంతా", hi: "पूरा दिन" },
  "new.dayTrip": { en: "Day trip", te: "ఒక రోజు ట్రిప్", hi: "एक दिन की ट्रिप" },
  "new.oneNight": { en: "1 night", te: "1 రాత్రి", hi: "1 रात" },
  "new.twoNights": { en: "2 nights", te: "2 రాత్రులు", hi: "2 रातें" },
  "new.perPerson": { en: "Per person", te: "ఒక్కొక్కరికి", hi: "प्रति व्यक्ति" },
  "new.wholeGroup": { en: "For the whole group", te: "మొత్తం గ్రూప్‌కి", hi: "पूरे ग्रुप के लिए" },
  "new.groupTotal": { en: "Group total", te: "గ్రూప్ మొత్తం", hi: "ग्रुप का कुल" },
  "new.freeOnly": { en: "Free only", te: "ఉచితం మాత్రమే", hi: "सिर्फ़ मुफ़्त" },
  "new.budget": { en: "Budget", te: "బడ్జెట్", hi: "बजट" },
  "new.broke": { en: "Broke Mode", te: "Broke Mode", hi: "Broke Mode" },
  "new.brokeHint": {
    en: "Free and cheap first. Unknown prices never count as free.",
    te: "ఉచితం, తక్కువ ఖర్చువి ముందు. తెలియని ధరను ఎప్పుడూ ఉచితంగా లెక్కించం.",
    hi: "मुफ़्त और सस्ते पहले। अनजानी क़ीमत को कभी मुफ़्त नहीं माना जाता।",
  },
  "new.brokeToast": { en: "Flipped to the B-side", te: "B-సైడ్‌కి తిప్పాం", hi: "B-साइड पर पलट दिया" },
  "new.brokeToastBody": { en: "Free & cheap plans play first.", te: "ఉచిత, తక్కువ ఖర్చు ప్లాన్‌లు ముందు.", hi: "मुफ़्त और सस्ते प्लान पहले।" },
  "new.transport": { en: "Budget includes getting there", te: "బడ్జెట్‌లో ప్రయాణ ఖర్చు కూడా", hi: "बजट में आने-जाने का ख़र्च भी" },
  "new.transportHint": { en: "Count autos & tickets inside the budget.", te: "ఆటోలు, టికెట్లు బడ్జెట్‌లోనే లెక్కించండి.", hi: "ऑटो और टिकट बजट में ही गिनें।" },
  "new.unconfirmed": { en: "Show places with unconfirmed prices", te: "ధర నిర్ధారించని ప్రదేశాలు కూడా చూపించు", hi: "बिना पुष्टि वाली क़ीमत की जगहें भी दिखाएँ" },
  "new.unconfirmedHint": { en: "They'll be clearly marked.", te: "వాటిని స్పష్టంగా గుర్తిస్తాం.", hi: "उन्हें साफ़ तौर पर चिह्नित किया जाएगा।" },
  "new.pickInterests": {
    en: "Pick up to 5 things you're into. Your friends add theirs next.",
    te: "మీకు ఇష్టమైనవి 5 వరకు ఎంచుకోండి. తర్వాత మీ స్నేహితులు వాళ్లవి జోడిస్తారు.",
    hi: "अपनी पसंद की 5 चीज़ें तक चुनें। फिर दोस्त अपनी जोड़ेंगे।",
  },
  "new.mood": { en: "Today's mood", te: "ఈరోజు మూడ్", hi: "आज का मूड" },
  "new.record": { en: "Press record", te: "రికార్డ్ నొక్కండి", hi: "रिकॉर्ड दबाएँ" },
  "new.recording": { en: "Recording", te: "రికార్డ్ అవుతోంది", hi: "रिकॉर्ड हो रहा है" },
  "new.firstTrack": { en: "laying down the first track…", te: "మొదటి ట్రాక్ రికార్డ్ అవుతోంది…", hi: "पहला ट्रैक रिकॉर्ड हो रहा है…" },
  "new.errPlace": { en: "Pick where you're starting from.", te: "ఎక్కడి నుంచి మొదలో ఎంచుకోండి.", hi: "शुरुआत की जगह चुनें।" },
  "new.errPast": { en: "That time has already passed today.", te: "ఈరోజు ఆ సమయం ఇప్పటికే దాటిపోయింది.", hi: "आज वह समय निकल चुका है।" },
  "new.errInterest": { en: "Add at least one track you're into.", te: "మీకు ఇష్టమైనది కనీసం ఒకటి జోడించండి.", hi: "कम से कम एक पसंद जोड़ें।" },
  "new.jammed": { en: "Tape jammed", te: "టేప్ ఇరుక్కుపోయింది", hi: "टेप अटक गया" },
  "new.tryAgain": { en: "Try again.", te: "మళ్లీ ప్రయత్నించండి.", hi: "फिर से कोशिश करें।" },

  // Travel modes
  "travel.cab_auto": { en: "Auto / cab", te: "ఆటో / క్యాబ్", hi: "ऑटो / कैब" },
  "travel.metro_bus": { en: "Metro / bus", te: "మెట్రో / బస్", hi: "मेट्रो / बस" },
  "travel.two_wheeler": { en: "Bike", te: "బైక్", hi: "बाइक" },
  "travel.walking": { en: "Walking", te: "నడక", hi: "पैदल" },

  // Track form (join / edit)
  "track.name": { en: "Your name on the tape", te: "టేప్‌పై మీ పేరు", hi: "टेप पर आपका नाम" },
  "track.into": { en: "What you're into · up to 5", te: "మీకు ఇష్టమైనవి · 5 వరకు", hi: "आपकी पसंद · 5 तक" },
  "track.mustPlays": {
    en: "★ Must-plays · star up to 2 (optional)",
    te: "★ తప్పనిసరి · 2 వరకు స్టార్ చేయండి (ఐచ్ఛికం)",
    hi: "★ ज़रूरी · 2 तक स्टार करें (वैकल्पिक)",
  },
  "track.skips": { en: "⏭ Hard skips (optional)", te: "⏭ వద్దు అనుకునేవి (ఐచ్ఛికం)", hi: "⏭ बिल्कुल नहीं (वैकल्पिक)" },
  "track.mood": { en: "Mood", te: "మూడ్", hi: "मूड" },
  "track.note": { en: "Liner note (optional)", te: "చిన్న నోట్ (ఐచ్ఛికం)", hi: "छोटा नोट (वैकल्पिक)" },
  "track.notePh": { en: "e.g. back by 9, early meeting", te: "ఉదా: 9 కల్లా తిరిగి రావాలి", hi: "जैसे: 9 बजे तक लौटना है" },
  "track.errName": {
    en: "Add a nickname so the group knows it's you.",
    te: "గ్రూప్‌కి మీరెవరో తెలిసేలా ఒక పేరు పెట్టండి.",
    hi: "एक नाम डालें ताकि ग्रुप को पता चले कि आप कौन हैं।",
  },
  "track.errInterest": { en: "Pick at least one thing you're into.", te: "కనీసం ఒక ఇష్టమైనది ఎంచుకోండి.", hi: "कम से कम एक पसंद चुनें।" },
  "track.recording": { en: "Recording…", te: "రికార్డ్ అవుతోంది…", hi: "रिकॉर्ड हो रहा है…" },
  "track.join": { en: "Record my track", te: "నా ట్రాక్ రికార్డ్ చేయి", hi: "मेरा ट्रैक रिकॉर्ड करें" },
  "track.save": { en: "Save my track", te: "నా ట్రాక్ సేవ్ చేయి", hi: "मेरा ट्रैक सेव करें" },
} satisfies Record<string, Entry>;

export type MessageKey = keyof typeof MESSAGES;

interface I18n {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
  /** Pick the right language from a taxonomy label ({ en, te, hi? }). */
  label: (l: { en: string; te?: string; hi?: string }) => string;
}

const I18nContext = createContext<I18n | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "te" || saved === "hi") setLangState(saved);
    } catch {
      /* storage unavailable: stay in English */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo<I18n>(() => {
    const t: I18n["t"] = (key, vars) => {
      const entry = MESSAGES[key] as Entry;
      let s = entry[lang] ?? entry.en;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    };
    return { lang, setLang, t, label: (l) => l[lang] ?? l.en };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <LanguageProvider>");
  return ctx;
}
