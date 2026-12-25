import type { Dictionary, Language } from "@/lib/languages";
import hi from "./hi.json";

/** For the server. The app loads only the language it needs. */
const DICTIONARIES: Partial<Record<Language, Dictionary>> = { hi };
export const wordsFor = (language: Language = "en") => DICTIONARIES[language] ?? {};
