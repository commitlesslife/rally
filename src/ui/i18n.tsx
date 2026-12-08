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
/** Date/number locale for each language. */
export const LOCALE: Record<Lang, string> = { en: "en-IN", te: "te-IN", hi: "hi-IN" };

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
  "new.rain": { en: "Rain plan ☔", te: "వర్షం ప్లాన్ ☔", hi: "बारिश वाला प्लान ☔" },
  "new.rainHint": {
    en: "Skip outdoor-only spots and put indoor ones first.",
    te: "బయటి ప్రదేశాలు వదిలి, లోపలి ప్రదేశాలు ముందు.",
    hi: "सिर्फ़ खुली जगहें हटाओ, अंदर वाली पहले।",
  },
  "mix.rainPlan": { en: "☔ Rain plan", te: "☔ వర్షం ప్లాన్", hi: "☔ बारिश वाला प्लान" },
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

  // Landing
  "land.startMix": { en: "Start a mix", te: "మిక్స్ మొదలుపెట్టండి", hi: "मिक्स शुरू करें" },
  "land.stickerRec": { en: "◉ Rec · Hyderabad", te: "◉ రికార్డ్ · హైదరాబాద్", hi: "◉ रिकॉर्ड · हैदराबाद" },
  "land.stickerSide": { en: "Side A · tonight", te: "సైడ్ A · ఈ రాత్రి", hi: "साइड A · आज रात" },
  "land.heroA": { en: "Press", te: "ఈ రాత్రికి", hi: "आज रात" },
  "land.heroB": { en: "record", te: "రికార్డ్", hi: "रिकॉर्ड" },
  "land.heroC": { en: "on tonight.", te: "నొక్కండి.", hi: "दबाएँ।" },
  "land.lede": {
    en: "Make a mixtape of plans with your friends. Everyone adds what they're into, and Rally finds Hyderabad plans",
    te: "మీ స్నేహితులతో కలిసి ప్లాన్‌ల మిక్స్‌టేప్ చేయండి. అందరూ వాళ్లకి ఇష్టమైనవి జోడిస్తారు, Rally ఇలాంటి హైదరాబాద్ ప్లాన్‌లు వెతుకుతుంది:",
    hi: "दोस्तों के साथ प्लान की मिक्सटेप बनाइए। सब अपनी पसंद जोड़ते हैं, और Rally ढूँढता है हैदराबाद के ऐसे प्लान जिनमें",
  },
  "land.ledeEnd": { en: "nobody has to sit out", te: "ఎవరూ వెనక ఉండిపోవాల్సిన అవసరం లేనివి", hi: "किसी को पीछे नहीं रहना पड़ता" },
  "land.howLink": { en: "How it plays ↓", te: "ఎలా పనిచేస్తుంది ↓", hi: "कैसे काम करता है ↓" },
  "land.fine": { en: "Free · no accounts · 18+ only", te: "ఉచితం · అకౌంట్ అవసరం లేదు · 18+ మాత్రమే", hi: "मुफ़्त · अकाउंट की ज़रूरत नहीं · सिर्फ़ 18+" },
  "land.nowMixing": { en: "now mixing", te: "ఇప్పుడు మిక్స్ అవుతోంది", hi: "अभी मिक्स हो रहा है" },
  "land.nowMixingSub": { en: "4 friends · ₹300 each", te: "4 స్నేహితులు · ఒక్కొక్కరికి ₹300", hi: "4 दोस्त · हर एक ₹300" },
  "land.mq1": { en: "Now playing in Hyderabad", te: "హైదరాబాద్‌లో ఇప్పుడు", hi: "अभी हैदराबाद में" },
  "land.mq2": { en: "Irani chai at the Old City", te: "ఓల్డ్ సిటీలో ఇరానీ చాయ్", hi: "पुराने शहर में ईरानी चाय" },
  "land.mq3": { en: "Sunset at Durgam Cheruvu", te: "దుర్గం చెరువు దగ్గర సూర్యాస్తమయం", hi: "दुर्गम चेरुवु पर सूर्यास्त" },
  "land.mq4": { en: "Board-game nights", te: "బోర్డ్ గేమ్ రాత్రులు", hi: "बोर्ड गेम की रातें" },
  "land.mq5": { en: "Golconda echoes", te: "గోల్కొండ ప్రతిధ్వనులు", hi: "गोलकोंडा की गूँज" },
  "land.mq6": { en: "Open mic Thursdays", te: "గురువారం ఓపెన్ మైక్", hi: "गुरुवार ओपन माइक" },
  "land.mq7": { en: "Broke & still fun", te: "డబ్బు లేకపోయినా సరదాగా", hi: "जेब ख़ाली, फिर भी मज़ा" },
  "land.tracklist": { en: "Tracklist", te: "ట్రాక్‌లిస్ట్", hi: "ट्रैकलिस्ट" },
  "land.howTitle": { en: "How it plays", te: "ఎలా పనిచేస్తుంది", hi: "कैसे काम करता है" },
  "land.trackN": { en: "TRACK {n}", te: "ట్రాక్ {n}", hi: "ट्रैक {n}" },
  "land.s1t": { en: "Press record", te: "రికార్డ్ నొక్కండి", hi: "रिकॉर्ड दबाएँ" },
  "land.s1b": {
    en: "Set when, where you're starting, and the budget. Broke? Flip to the B-side.",
    te: "ఎప్పుడు, ఎక్కడి నుంచి, బడ్జెట్ ఎంతో సెట్ చేయండి. డబ్బు తక్కువా? B-సైడ్‌కి తిప్పండి.",
    hi: "कब, कहाँ से और बजट कितना, ये सेट करें। जेब ख़ाली? B-साइड पर पलटें।",
  },
  "land.s2t": { en: "Pass the mic", te: "మైక్ అందించండి", hi: "माइक आगे बढ़ाएँ" },
  "land.s2b": {
    en: "Drop the link in the group chat. Friends add their tracks: what they love, what they'd skip. No accounts.",
    te: "లింక్‌ను గ్రూప్ చాట్‌లో పెట్టండి. స్నేహితులు వాళ్ల ట్రాక్‌లు జోడిస్తారు: ఏం ఇష్టం, ఏం వద్దు. అకౌంట్ అవసరం లేదు.",
    hi: "लिंक ग्रुप चैट में डालें। दोस्त अपने ट्रैक जोड़ते हैं: क्या पसंद है, क्या नहीं। अकाउंट की ज़रूरत नहीं।",
  },
  "land.s3t": { en: "Play the mix", te: "మిక్స్ ప్లే చేయండి", hi: "मिक्स चलाएँ" },
  "land.s3b": {
    en: "Rally mixes a tracklist of real Hyderabad plans where even the hardest-to-please friend is still vibing.",
    te: "అందరినీ మెప్పించడం కష్టమైన స్నేహితుడు కూడా ఆనందించే నిజమైన హైదరాబాద్ ప్లాన్‌ల లిస్ట్‌ను Rally తయారు చేస్తుంది.",
    hi: "Rally हैदराबाद के असली प्लान की ऐसी लिस्ट बनाता है जिसमें सबसे मुश्किल से ख़ुश होने वाला दोस्त भी मज़े में रहे।",
  },
  "land.fairKicker": { en: "The fairness bit", te: "న్యాయం విషయం", hi: "निष्पक्षता की बात" },
  "land.fairTitle": { en: "We don't play the loudest friend's song.", te: "గట్టిగా మాట్లాడే స్నేహితుడి పాటే ప్లే చేయం.", hi: "हम सबसे ऊँची आवाज़ वाले दोस्त का गाना नहीं बजाते।" },
  "land.fairBody": {
    en: "Rally ranks plans by how the least happy person feels first, then everyone else. Tap the two mixes and watch the levels.",
    te: "Rally ముందుగా తక్కువ సంతోషంగా ఉన్నవారి గురించి ఆలోచించి, తర్వాత మిగతా అందరి గురించి ప్లాన్‌లకు ర్యాంక్ ఇస్తుంది. రెండు మిక్స్‌లను నొక్కి లెవెల్స్ చూడండి.",
    hi: "Rally पहले सबसे कम ख़ुश व्यक्ति को देखकर, फिर बाक़ी सबको देखकर प्लान की रैंक तय करता है। दोनों मिक्स पर टैप करके लेवल देखें।",
  },
  "land.compare": { en: "Compare mixes", te: "మిక్స్‌లను పోల్చండి", hi: "मिक्स की तुलना करें" },
  "land.loudest": { en: "Loudest friend picks", te: "గట్టి స్నేహితుడి ఎంపిక", hi: "सबसे ऊँची आवाज़ की पसंद" },
  "land.rallyMix": { en: "Rally mix", te: "Rally మిక్స్", hi: "Rally मिक्स" },
  "land.you": { en: "You", te: "మీరు", hi: "आप" },
  "land.fairYes": { en: "everyone's in. nobody's sulking in the auto.", te: "అందరూ ఉన్నారు. ఆటోలో ఎవరూ మూతి ముడుచుకోవట్లేదు.", hi: "सब शामिल हैं। ऑटो में कोई मुँह नहीं फुलाए बैठा।" },
  "land.fairNo": { en: "Ravi & Zoya are already texting excuses…", te: "రవి, జోయా ఇప్పటికే సాకులు టెక్స్ట్ చేస్తున్నారు…", hi: "रवि और ज़ोया अभी से बहाने भेज रहे हैं…" },
  "land.illustration": { en: "Illustration", te: "ఉదాహరణ మాత్రమే", hi: "सिर्फ़ उदाहरण" },
  "land.brokeTitle": { en: "Flip the tape when you're broke.", te: "డబ్బు తక్కువగా ఉంటే టేప్ తిప్పండి.", hi: "जेब ख़ाली हो तो टेप पलट दें।" },
  "land.brokeBody": {
    en: "Free and cheap plans play first. A price we haven't checked never sneaks in as \u201cfree\u201d.",
    te: "ఉచిత, తక్కువ ఖర్చు ప్లాన్‌లు ముందు వస్తాయి. మేము చెక్ చేయని ధర ఎప్పుడూ \u201cఉచితం\u201dగా చూపించం.",
    hi: "मुफ़्त और सस्ते प्लान पहले आते हैं। जिस क़ीमत की हमने जाँच नहीं की, उसे कभी \u201cमुफ़्त\u201d नहीं दिखाते।",
  },
  "land.liner": { en: "Liner notes", te: "చిన్న నోట్స్", hi: "छोटे नोट्स" },
  "land.l1": { en: "🔗 Plans live on a private link that expires after the outing.", te: "🔗 ప్లాన్‌లు ఒక ప్రైవేట్ లింక్‌లో ఉంటాయి, బయటకు వెళ్లొచ్చాక ఆ లింక్ ముగుస్తుంది.", hi: "🔗 प्लान एक प्राइवेट लिंक पर रहते हैं जो घूमने के बाद ख़त्म हो जाता है।" },
  "land.l2": { en: "🧭 Travel times from where you actually start, metro & bus included.", te: "🧭 మీరు బయలుదేరే చోటు నుంచి ప్రయాణ సమయం, మెట్రో & బస్ కూడా.", hi: "🧭 जहाँ से आप निकलते हैं वहाँ से सफ़र का समय, मेट्रो और बस भी।" },
  "land.l3": { en: "🏷️ Every plan shows where its info came from and when it was checked.", te: "🏷️ ప్రతి ప్లాన్‌కి సమాచారం ఎక్కడిదో, ఎప్పుడు చెక్ చేశామో చూపిస్తాం.", hi: "🏷️ हर प्लान बताता है कि जानकारी कहाँ से आई और कब जाँची गई।" },
  "land.cta": { en: "The group chat can stop arguing now.", te: "ఇక గ్రూప్ చాట్‌లో గొడవలు ఆపేయొచ్చు.", hi: "अब ग्रुप चैट में बहस बंद हो सकती है।" },

  // Header sound + footer
  "sound.music": { en: "Music", te: "సంగీతం", hi: "संगीत" },
  "sound.vibing": { en: "Vibing", te: "వైబ్", hi: "वाइब" },
  "sound.play": { en: "Play an original lo-fi loop", te: "లో-ఫై సంగీతం ప్లే చేయి", hi: "लो-फ़ाई संगीत चलाएँ" },
  "sound.pause": { en: "Pause the lo-fi loop", te: "సంగీతం ఆపు", hi: "संगीत रोकें" },
  "sound.mute": { en: "Mute sound effects", te: "శబ్దాలు ఆపు", hi: "आवाज़ें बंद करें" },
  "sound.unmute": { en: "Unmute sound effects", te: "శబ్దాలు ఆన్ చేయి", hi: "आवाज़ें चालू करें" },
  "foot.tagline": { en: "Group plans in Hyderabad that nobody has to sit out.", te: "ఎవరూ వెనక ఉండిపోవాల్సిన అవసరం లేని హైదరాబాద్ గ్రూప్ ప్లాన్‌లు.", hi: "हैदराबाद के ग्रुप प्लान जिनमें किसी को पीछे नहीं रहना पड़ता।" },
  "foot.fine": { en: "The fine print", te: "ముఖ్యమైన వివరాలు", hi: "ज़रूरी बातें" },
  "foot.adults": {
    en: "Rally is for adults 18+. No accounts. Plans and picks delete themselves after the outing.",
    te: "Rally 18+ పెద్దలకు మాత్రమే. అకౌంట్ అవసరం లేదు. బయటకు వెళ్లొచ్చాక ప్లాన్‌లు వాటంతట అవే తొలగిపోతాయి.",
    hi: "Rally 18+ वयस्कों के लिए है। अकाउंट नहीं चाहिए। घूमने के बाद प्लान अपने-आप मिट जाते हैं।",
  },
  "foot.unchecked": {
    en: "Prices or times we haven't checked are labelled. Always confirm on the official page.",
    te: "మేము చెక్ చేయని ధరలు, సమయాలను గుర్తిస్తాం. వెళ్లే ముందు అధికారిక పేజీలో నిర్ధారించుకోండి.",
    hi: "जिन क़ीमतों या समय की जाँच नहीं हुई, उन्हें चिह्नित करते हैं। जाने से पहले आधिकारिक पेज पर ज़रूर देखें।",
  },
  "foot.credits": { en: "Data credits", te: "డేటా క్రెడిట్స్", hi: "डेटा क्रेडिट" },
  "foot.sounds": { en: "Music and sounds are generated live in your browser.", te: "సంగీతం, శబ్దాలు మీ బ్రౌజర్‌లోనే తయారవుతాయి.", hi: "संगीत और आवाज़ें आपके ब्राउज़र में ही बनती हैं।" },
  "foot.privacy": { en: "Privacy", te: "గోప్యత", hi: "गोपनीयता" },
  "foot.terms": { en: "Terms", te: "నిబంధనలు", hi: "शर्तें" },
  "foot.dataCredits": { en: "Data & credits", te: "డేటా & క్రెడిట్స్", hi: "डेटा और क्रेडिट" },

  // Lobby
  "lobby.addedTrack": { en: "{name} added a track", te: "{name} ఒక ట్రాక్ జోడించారు", hi: "{name} ने ट्रैक जोड़ा" },
  "lobby.mixBetter": { en: "The mix just got better.", te: "మిక్స్ ఇంకా బాగైంది.", hi: "मिक्स और बेहतर हो गया।" },
  "lobby.invite": {
    en: "Add your track to our Rally mix 📼 (pick what you're into, takes 30 sec):",
    te: "మన Rally మిక్స్‌కి మీ ట్రాక్ జోడించండి 📼 (మీకు ఇష్టమైనవి ఎంచుకోండి, 30 సెకన్లు చాలు):",
    hi: "हमारे Rally मिक्स में अपना ट्रैक जोड़ें 📼 (अपनी पसंद चुनें, बस 30 सेकंड):",
  },
  "lobby.copied": { en: "Link copied", te: "లింక్ కాపీ అయింది", hi: "लिंक कॉपी हो गया" },
  "lobby.paste": { en: "Paste it in the group chat.", te: "గ్రూప్ చాట్‌లో పేస్ట్ చేయండి.", hi: "ग्रुप चैट में पेस्ट करें।" },
  "lobby.errAdd": { en: "Could not add your track.", te: "మీ ట్రాక్ జోడించలేకపోయాం.", hi: "आपका ट्रैक नहीं जुड़ सका।" },
  "lobby.onTape": { en: "You're on the tape!", te: "మీరు టేప్‌లో ఉన్నారు!", hi: "आप टेप पर हैं!" },
  "lobby.wait": { en: "Now wait for the others, or play the mix.", te: "ఇప్పుడు మిగతావాళ్ల కోసం ఆగండి, లేదా మిక్స్ ప్లే చేయండి.", hi: "अब बाक़ी लोगों का इंतज़ार करें, या मिक्स चलाएँ।" },
  "lobby.errRecord": { en: "Couldn't record that", te: "రికార్డ్ చేయలేకపోయాం", hi: "रिकॉर्ड नहीं हो सका" },
  "lobby.rerecorded": { en: "Track re-recorded", te: "ట్రాక్ మళ్లీ రికార్డ్ అయింది", hi: "ट्रैक फिर से रिकॉर्ड हुआ" },
  "lobby.errSave": { en: "Couldn't save", te: "సేవ్ కాలేదు", hi: "सेव नहीं हुआ" },
  "lobby.left": { en: "You left the mix", te: "మీరు మిక్స్ నుంచి వెళ్లిపోయారు", hi: "आप मिक्स से निकल गए" },
  "lobby.eaten": { en: "This tape got eaten.", te: "ఈ టేప్ పాడైపోయింది.", hi: "यह टेप ख़राब हो गया।" },
  "lobby.eatenBody": {
    en: "The plan expired or the host deleted it. Plans clean themselves up after the outing.",
    te: "ప్లాన్ గడువు ముగిసింది లేదా హోస్ట్ తొలగించారు. బయటకు వెళ్లొచ్చాక ప్లాన్‌లు వాటంతట అవే తొలగిపోతాయి.",
    hi: "प्लान की मियाद ख़त्म हो गई या होस्ट ने उसे हटा दिया। घूमने के बाद प्लान अपने-आप मिट जाते हैं।",
  },
  "lobby.newMix": { en: "◉ Start a new mix", te: "◉ కొత్త మిక్స్ మొదలుపెట్టండి", hi: "◉ नया मिक्स शुरू करें" },
  "lobby.freeOnly": { en: "free only", te: "ఉచితం మాత్రమే", hi: "सिर्फ़ मुफ़्त" },
  "lobby.each": { en: "{amount} each", te: "ఒక్కొక్కరికి {amount}", hi: "हर एक {amount}" },
  "lobby.total": { en: "{amount} total", te: "మొత్తం {amount}", hi: "कुल {amount}" },
  "lobby.delete": { en: "Delete", te: "తొలగించు", hi: "हटाएँ" },
  "lobby.sideB": { en: "B-side · broke mode", te: "B-సైడ్ · broke mode", hi: "B-साइड · broke mode" },
  "lobby.sideA": { en: "Side A", te: "సైడ్ A", hi: "साइड A" },
  "lobby.from": { en: "from {place}", te: "{place} నుంచి", hi: "{place} से" },
  "lobby.hrs": { en: "{n} hrs", te: "{n} గంటలు", hi: "{n} घंटे" },
  "lobby.tracklist": { en: "Tracklist", te: "ట్రాక్‌లిస్ట్", hi: "ट्रैकलिस्ट" },
  "lobby.recorded": { en: "{n}/{total} recorded", te: "{total}లో {n} రికార్డ్ అయ్యాయి", hi: "{total} में से {n} रिकॉर्ड" },
  "lobby.host": { en: "host", te: "హోస్ట్", hi: "होस्ट" },
  "lobby.you": { en: "you", te: "మీరు", hi: "आप" },
  "lobby.interests": { en: "interests", te: "ఇష్టాలు", hi: "पसंद" },
  "lobby.waiting": { en: "waiting for a friend…", te: "స్నేహితుడి కోసం ఎదురుచూస్తోంది…", hi: "दोस्त का इंतज़ार…" },
  "lobby.passMic": { en: "Pass the mic", te: "మైక్ అందించండి", hi: "माइक आगे बढ़ाएँ" },
  "lobby.getEveryone": { en: "Get everyone on the tape", te: "అందరినీ టేప్‌లోకి తీసుకురండి", hi: "सबको टेप पर लाइए" },
  "lobby.linkNote": { en: "Anyone with this link can add their track. It expires after the outing.", te: "ఈ లింక్ ఉన్న ఎవరైనా ట్రాక్ జోడించవచ్చు. బయటకు వెళ్లొచ్చాక ఇది ముగుస్తుంది.", hi: "इस लिंक वाला कोई भी ट्रैक जोड़ सकता है। घूमने के बाद यह ख़त्म हो जाता है।" },
  "lobby.copy": { en: "Copy link", te: "లింక్ కాపీ", hi: "लिंक कॉपी करें" },
  "lobby.share": { en: "Share", te: "షేర్", hi: "शेयर" },
  "lobby.yourTrack": { en: "Your track", te: "మీ ట్రాక్", hi: "आपका ट्रैक" },
  "lobby.youreOn": { en: "You're on the tape, {name}.", te: "{name}, మీరు టేప్‌లో ఉన్నారు.", hi: "{name}, आप टेप पर हैं।" },
  "lobby.rerecord": { en: "🔁 Re-record", te: "🔁 మళ్లీ రికార్డ్", hi: "🔁 फिर से रिकॉर्ड" },
  "lobby.leave": { en: "Leave", te: "వెళ్లిపోండి", hi: "छोड़ें" },
  "lobby.rerecordTitle": { en: "Re-record your track", te: "మీ ట్రాక్ మళ్లీ రికార్డ్ చేయండి", hi: "अपना ट्रैक फिर से रिकॉर्ड करें" },
  "lobby.full": { en: "Tape's full", te: "టేప్ నిండిపోయింది", hi: "टेप भर गया" },
  "lobby.allTaken": { en: "All {n} spots are taken.", te: "మొత్తం {n} స్థానాలు నిండిపోయాయి.", hi: "सभी {n} जगहें भर गईं।" },
  "lobby.askHost": { en: "Ask the host to make room, or just listen to the mix.", te: "హోస్ట్‌ని చోటు కల్పించమని అడగండి, లేదా మిక్స్ వినండి.", hi: "होस्ट से जगह बनाने को कहें, या बस मिक्स सुनें।" },
  "lobby.addYours": { en: "Add your track", te: "మీ ట్రాక్ జోడించండి", hi: "अपना ट्रैक जोड़ें" },
  "lobby.whatInto": { en: "What are you into?", te: "మీకు ఏం ఇష్టం?", hi: "आपको क्या पसंद है?" },
  "lobby.thirtySec": { en: "30 seconds, no account. Only this group sees it.", te: "30 సెకన్లు, అకౌంట్ అవసరం లేదు. ఈ గ్రూప్‌కి మాత్రమే కనిపిస్తుంది.", hi: "30 सेकंड, कोई अकाउंट नहीं। सिर्फ़ यह ग्रुप देखता है।" },
  "lobby.ready": { en: "Ready when you are", te: "మీరు సిద్ధమైనప్పుడు", hi: "जब आप तैयार हों" },
  "lobby.playAnyway": { en: "{n} of {total} in. Play anyway?", te: "{total}లో {n} మంది వచ్చారు. అయినా ప్లే చేయాలా?", hi: "{total} में से {n} आ गए। फिर भी चलाएँ?" },
  "lobby.everyoneIn": { en: "Everyone's in.", te: "అందరూ వచ్చేశారు.", hi: "सब आ गए।" },
  "lobby.play": { en: "▶ Play the mix", te: "▶ మిక్స్ ప్లే చేయండి", hi: "▶ मिक्स चलाएँ" },
  "lobby.deletePlan": { en: "Delete this plan", te: "ఈ ప్లాన్ తొలగించండి", hi: "यह प्लान हटाएँ" },
  "lobby.erase": { en: "Erase tape", te: "టేప్ చెరిపేయండి", hi: "टेप मिटाएँ" },
  "lobby.deleteQ": { en: "Delete this mix for everyone?", te: "అందరి కోసం ఈ మిక్స్ తొలగించాలా?", hi: "सबके लिए यह मिक्स हटाएँ?" },
  "lobby.deleteBody": { en: "Everyone's picks and votes are wiped right away. This can't be undone.", te: "అందరి ఎంపికలు, ఓట్లు వెంటనే చెరిగిపోతాయి. దీన్ని వెనక్కి తీసుకోలేం.", hi: "सबकी पसंद और वोट तुरंत मिट जाएँगे। इसे वापस नहीं किया जा सकता।" },
  "lobby.keep": { en: "Keep it", te: "ఉంచండి", hi: "रहने दें" },

  // Results (the Mix)
  "mix.crowdTop": {
    en: "The group agrees: {title} is on repeat for {n} of you.",
    te: "గ్రూప్ ఒప్పుకుంది: {title} మీలో {n} మందికి నచ్చింది.",
    hi: "ग्रुप सहमत है: {title} आप में से {n} लोगों को पसंद है।",
  },
  "mix.crowdPick": {
    en: "Group favourite so far: {title} (track {track}) with {n} hearts.",
    te: "ఇప్పటివరకు గ్రూప్ ఫేవరెట్: {title} (ట్రాక్ {track}), {n} హార్ట్‌లు.",
    hi: "अब तक ग्रुप की पसंद: {title} (ट्रैक {track}), {n} दिल।",
  },
  "mix.onRepeat": { en: "On repeat", te: "మళ్లీ మళ్లీ", hi: "बार-बार" },
  "mix.skip": { en: "Skip", te: "వద్దు", hi: "छोड़ें" },
  "mix.thanks": { en: "Thanks! We'll check it.", te: "ధన్యవాదాలు! మేము చెక్ చేస్తాం.", hi: "धन्यवाद! हम जाँच करेंगे।" },
  "mix.errSend": { en: "Couldn't send that", te: "పంపలేకపోయాం", hi: "भेज नहीं सके" },
  "mix.wrongHere": { en: "Something wrong here?", te: "ఇక్కడ ఏదైనా తప్పుందా?", hi: "यहाँ कुछ ग़लत है?" },
  "mix.rPrice": { en: "Price", te: "ధర", hi: "क़ीमत" },
  "mix.rHours": { en: "Timings", te: "సమయాలు", hi: "समय" },
  "mix.rClosed": { en: "Closed", te: "మూసివేశారు", hi: "बंद है" },
  "mix.rAge": { en: "Age rule", te: "వయసు నియమం", hi: "उम्र का नियम" },
  "mix.rLink": { en: "Link", te: "లింక్", hi: "लिंक" },
  "mix.rOther": { en: "Other", te: "ఇతర", hi: "अन्य" },
  "mix.whatSaw": { en: "What did you see? (optional)", te: "మీరు ఏం చూశారు? (ఐచ్ఛికం)", hi: "आपने क्या देखा? (वैकल्पिक)" },
  "mix.sendReport": { en: "Send report", te: "రిపోర్ట్ పంపండి", hi: "रिपोर्ट भेजें" },
  "mix.errMix": { en: "Couldn't mix that", te: "మిక్స్ చేయలేకపోయాం", hi: "मिक्स नहीं हो सका" },
  "mix.tryMoment": { en: "Try again in a moment.", te: "కాసేపట్లో మళ్లీ ప్రయత్నించండి.", hi: "थोड़ी देर में फिर कोशिश करें।" },
  "mix.trackFirst": { en: "Add your track first", te: "ముందు మీ ట్రాక్ జోడించండి", hi: "पहले अपना ट्रैक जोड़ें" },
  "mix.votesPerPerson": { en: "Votes count per person.", te: "ఓట్లు ఒక్కొక్కరికి లెక్కిస్తాం.", hi: "वोट हर व्यक्ति के गिने जाते हैं।" },
  "mix.shareTitle": { en: "Our Rally mix", te: "మన Rally మిక్స్", hi: "हमारा Rally मिक्स" },
  "mix.shareText": { en: "Here's tonight's mix 📼", te: "ఈ రాత్రి మిక్స్ ఇదిగో 📼", hi: "आज रात का मिक्स यह रहा 📼" },
  "mix.copied": { en: "Mix link copied", te: "మిక్స్ లింక్ కాపీ అయింది", hi: "मिक्स लिंक कॉपी हो गया" },
  "mix.expired": { en: "The plan expired or was deleted.", te: "ప్లాన్ గడువు ముగిసింది లేదా తొలగించారు.", hi: "प्लान की मियाद ख़त्म हो गई या हटा दिया गया।" },
  "mix.rewinding": { en: "rewinding through Hyderabad…", te: "హైదరాబాద్ అంతా వెతుకుతున్నాం…", hi: "पूरा हैदराबाद खँगाल रहे हैं…" },
  "mix.lobby": { en: "← Lobby", te: "← లాబీ", hi: "← लॉबी" },
  "mix.nowPlaying": { en: "▶ Now playing", te: "▶ ఇప్పుడు ప్లే అవుతోంది", hi: "▶ अभी चल रहा है" },
  "mix.title": { en: "The Rally Mix", te: "Rally మిక్స్", hi: "Rally मिक्स" },
  "mix.mixedFor": { en: "Mixed for {n} {who} · from {place} · {when}", te: "{n} {who} కోసం · {place} నుంచి · {when}", hi: "{n} {who} के लिए · {place} से · {when}" },
  "mix.person": { en: "person", te: "వ్యక్తి", hi: "व्यक्ति" },
  "mix.friends": { en: "friends", te: "స్నేహితులు", hi: "दोस्तों" },
  "mix.bside": { en: " · B-side (broke mode)", te: " · B-సైడ్ (broke mode)", hi: " · B-साइड (broke mode)" },
  "mix.picture": { en: "Share picture", te: "చిత్రం షేర్ చేయండి", hi: "तस्वीर शेयर करें" },
  "mix.pictureMaking": { en: "Making it…", te: "తయారవుతోంది…", hi: "बन रही है…" },
  "mix.pictureTitle": { en: "Our Rally plan", te: "మన Rally ప్లాన్", hi: "हमारा Rally प्लान" },
  "mix.pictureSaved": { en: "Picture saved. Post it to your story!", te: "చిత్రం సేవ్ అయింది. మీ స్టోరీలో పెట్టండి!", hi: "तस्वीर सेव हो गई। अपनी स्टोरी पर डालें!" },
  "mix.pictureFailed": { en: "Couldn't make the picture. Try again.", te: "చిత్రం తయారు కాలేదు. మళ్లీ ప్రయత్నించండి.", hi: "तस्वीर नहीं बन पाई। फिर कोशिश करें।" },
  "mix.waMsg": { en: "Our Rally mix for {when}: {top}", te: "{when} కోసం మన Rally మిక్స్: {top}", hi: "{when} के लिए हमारा Rally मिक्स: {top}" },
  "mix.waMore": { en: " + {n} more picks", te: " + మరో {n} ఎంపికలు", hi: " + {n} और विकल्प" },
  "mix.waMoreOne": { en: " + 1 more pick", te: " + మరో 1 ఎంపిక", hi: " + 1 और विकल्प" },
  "mix.waVote": { en: ". Vote here 👉 ", te: ". ఇక్కడ ఓటు వేయండి 👉 ", hi: "। यहाँ वोट करें 👉 " },
  "mix.waPlain": { en: "Here's our Rally mix 📼 ", te: "మన Rally మిక్స్ ఇదిగో 📼 ", hi: "हमारा Rally मिक्स यह रहा 📼 " },
  "mix.remix": { en: "Remix", te: "రీమిక్స్", hi: "रीमिक्स" },
  "mix.share": { en: "Share", te: "షేర్", hi: "शेयर" },
  "mix.wantSay": { en: "Want a say? Add your track so the mix includes you, then vote.", te: "మీ అభిప్రాయం కావాలా? మీ ట్రాక్ జోడించండి, తర్వాత ఓటు వేయండి.", hi: "अपनी राय देनी है? अपना ट्रैक जोड़ें ताकि मिक्स में आप भी हों, फिर वोट करें।" },
  "mix.addMine": { en: "🎙 Add my track", te: "🎙 నా ట్రాక్ జోడించండి", hi: "🎙 मेरा ट्रैक जोड़ें" },
  "mix.titleTrack": { en: "TRACK 01 · TITLE TRACK", te: "ట్రాక్ 01 · టైటిల్ ట్రాక్", hi: "ट्रैक 01 · टाइटल ट्रैक" },
  "mix.tradeOff": { en: "Trade-off: {text}", te: "రాజీ: {text}", hi: "समझौता: {text}" },
  "mix.hrsApprox": { en: "~{n} hrs", te: "~{n} గంటలు", hi: "~{n} घंटे" },
  "mix.liner": { en: "Liner notes", te: "వివరాలు", hi: "विवरण" },
  "mix.levels": { en: "Group levels", te: "గ్రూప్ స్థాయిలు", hi: "ग्रुप लेवल" },
  "mix.fitsEach": { en: "How this fits each person", te: "ఇది ఒక్కొక్కరికి ఎంత సరిపోతుంది", hi: "यह हर व्यक्ति को कितना जँचता है" },
  "mix.taller": { en: "Taller bar = better fit for that person.", te: "పొడవైన బార్ = ఆ వ్యక్తికి ఎక్కువ సరిపోతుంది.", hi: "लंबी पट्टी = उस व्यक्ति के लिए बेहतर।" },
  "mix.checked": { en: "Checked {date}", te: "{date}న చెక్ చేశాం", hi: "{date} को जाँचा" },
  "mix.restOfTape": { en: "The rest of the tape", te: "టేప్‌లో మిగతావి", hi: "टेप का बाक़ी हिस्सा" },
  "mix.tracklist": { en: "Tracklist", te: "ట్రాక్‌లిస్ట్", hi: "ट्रैकलिस्ट" },
  "mix.jammed": { en: "Tape jammed.", te: "టేప్ ఇరుక్కుపోయింది.", hi: "टेप अटक गया।" },
  "mix.jammedBody": { en: "Nothing fits all your limits at once. Loosen one and we'll remix:", te: "మీ అన్ని పరిమితులకు ఒకేసారి ఏదీ సరిపోవట్లేదు. ఒకటి సడలించండి, మళ్లీ మిక్స్ చేస్తాం:", hi: "आपकी सारी शर्तों पर एक साथ कुछ नहीं बैठता। एक ढीली करें, हम फिर मिक्स करेंगे:" },
  "mix.hostOnly": { en: "Only the host can loosen the limits.", te: "పరిమితులను హోస్ట్ మాత్రమే మార్చగలరు.", hi: "सिर्फ़ होस्ट शर्तें ढीली कर सकता है।" },
  "mix.bonus": { en: "Bonus tracks", te: "బోనస్ ట్రాక్‌లు", hi: "बोनस ट्रैक" },
  "mix.couldWork": { en: "Could work, prices unconfirmed", te: "సరిపోవచ్చు, ధరలు నిర్ధారించలేదు", hi: "चल सकते हैं, क़ीमत पक्की नहीं" },
  "mix.details": { en: "Details", te: "వివరాలు", hi: "विवरण" },
  "mix.cost": { en: "Cost", te: "ఖర్చు", hi: "ख़र्च" },
  "mix.gettingThere": { en: "Getting there", te: "ఎలా వెళ్లాలి", hi: "कैसे पहुँचें" },
  "mix.when": { en: "When", te: "ఎప్పుడు", hi: "कब" },
  "mix.age": { en: "Age", te: "వయసు", hi: "उम्र" },
  "mix.booking": { en: "Booking", te: "బుకింగ్", hi: "बुकिंग" },
  "mix.bookAhead": { en: "Book ahead", te: "ముందే బుక్ చేయండి", hi: "पहले से बुक करें" },
  "mix.walkIn": { en: "Walk in", te: "నేరుగా వెళ్లొచ్చు", hi: "सीधे जा सकते हैं" },
  "mix.source": { en: "Source", te: "మూలం", hi: "स्रोत" },
  "mix.sourceChecked": { en: "{source} · checked {date}", te: "{source} · {date}న చెక్ చేశాం", hi: "{source} · {date} को जाँचा" },
  "mix.unknown": { en: "Still unknown: {list}", te: "ఇంకా తెలియనివి: {list}", hi: "अभी अनजान: {list}" },
  "mix.official": { en: "Official page", te: "అధికారిక పేజీ", hi: "आधिकारिक पेज" },
  "mix.reportWrong": { en: "Report wrong info", te: "తప్పు సమాచారం తెలపండి", hi: "ग़लत जानकारी बताएँ" },
  "mix.travelUnknown": { en: "Travel time unknown", te: "ప్రయాణ సమయం తెలియదు", hi: "सफ़र का समय पता नहीं" },
  "mix.travelBy": { en: "{approx}{n} min by {how}", te: "{how}లో {approx}{n} నిమి", hi: "{how} से {approx}{n} मिनट" },
  "mix.srcDistance": { en: "Rough estimate from distance and time of day.", te: "దూరం, సమయం ఆధారంగా సుమారు అంచనా.", hi: "दूरी और समय के आधार पर मोटा अनुमान।" },
  "mix.srcRoad": { en: "Road-network estimate (OpenStreetMap) with a rush-hour factor.", te: "రోడ్ నెట్‌వర్క్ అంచనా (OpenStreetMap), రద్దీ సమయం కలిపి.", hi: "सड़क नेटवर्क अनुमान (OpenStreetMap), भीड़ के समय को जोड़कर।" },
  "mix.srcGtfs": { en: "From published Metro & TGSRTC timetables, incl. walking and waiting.", te: "మెట్రో & TGSRTC టైమ్‌టేబుల్స్ నుంచి, నడక, వేచి ఉండే సమయం కలిపి.", hi: "मेट्रो और TGSRTC की समय-सारणी से, पैदल चलना और इंतज़ार मिलाकर।" },
  "fresh.demo": { en: "Demo data", te: "డెమో డేటా", hi: "डेमो डेटा" },
  "fresh.checked": { en: "Checked", te: "చెక్ చేశాం", hi: "जाँचा हुआ" },
  "fresh.listed": { en: "Listed by source", te: "మూలంలో ఉంది", hi: "स्रोत में दर्ज" },
  "fresh.needs": { en: "Needs confirming", te: "నిర్ధారించాలి", hi: "पुष्टि बाक़ी" },

  // Map
  "map.show": { en: "🗺 Show on map", te: "🗺 మ్యాప్‌లో చూపించు", hi: "🗺 नक्शे पर दिखाएँ" },
  "map.hide": { en: "Hide map", te: "మ్యాప్ దాచు", hi: "नक्शा छिपाएँ" },
  "map.start": { en: "Start", te: "ప్రారంభం", hi: "शुरुआत" },
  "map.note": { en: "Numbers match the tracklist. Map © OpenStreetMap contributors.", te: "నంబర్లు ట్రాక్‌లిస్ట్‌కి సరిపోతాయి. మ్యాప్ © OpenStreetMap contributors.", hi: "नंबर ट्रैकलिस्ट से मेल खाते हैं। नक्शा © OpenStreetMap contributors." },
  "mix.tickets": { en: "Tickets & details", te: "టికెట్లు & వివరాలు", hi: "टिकट और जानकारी" },
  "photo.more": { en: "More photos", te: "మరిన్ని ఫోటోలు", hi: "और फ़ोटो" },
  "photo.n": { en: "Photo {n} of {total}", te: "ఫోటో {n} / {total}", hi: "फ़ोटो {n} / {total}" },
  "photo.credit": { en: "Photo: {credit} · {license}", te: "ఫోటో: {credit} · {license}", hi: "फ़ोटो: {credit} · {license}" },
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
