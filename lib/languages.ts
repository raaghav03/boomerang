/** The languages Sarvam can hear, translate and speak. */
export const LANGUAGES = {
  en: { name: "English", own: "English" },
  hi: { name: "Hindi", own: "हिन्दी" },
  bn: { name: "Bengali", own: "বাংলা" },
  gu: { name: "Gujarati", own: "ગુજરાતી" },
  kn: { name: "Kannada", own: "ಕನ್ನಡ" },
  ml: { name: "Malayalam", own: "മലയാളം" },
  mr: { name: "Marathi", own: "मराठी" },
  od: { name: "Odia", own: "ଓଡ଼ିଆ" },
  pa: { name: "Punjabi", own: "ਪੰਜਾਬੀ" },
  ta: { name: "Tamil", own: "தமிழ்" },
  te: { name: "Telugu", own: "తెలుగు" },
} as const;

export type Language = keyof typeof LANGUAGES;
export const CODES = Object.keys(LANGUAGES) as [Language, ...Language[]];
/** The ones people can pick. Add a language here once its text is translated and checked. */
export const READY: Language[] = ["en", "hi"];
export const toLanguage = (value: unknown): Language => CODES.find((code) => code === value) ?? "en";

/** For dates. Browsers call Odia "or", and the digits stay 0 to 9 like the rest of the app. */
export const locale = (language: Language) => `${language === "od" ? "or" : language}-IN-u-nu-latn`;

export type Dictionary = Record<string, string>;

/** The English text is the key, so anything not translated yet still shows in English. */
export const fill = (dictionary: Dictionary, text: string, values: Record<string, string | number> = {}) =>
  (dictionary[text] ?? text).replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));
