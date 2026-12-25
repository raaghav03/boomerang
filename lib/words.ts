import { Fragment, createElement, type ReactNode } from "react";
import { fill, type Dictionary, type Language } from "./languages";

let current: Language = "en";
let dictionary: Dictionary = {};

export const language = () => current;

/** Loads a language, so the next render uses it. */
export async function loadWords(next: Language) {
  dictionary = next === "en" ? {} : (await import(`../lang/${next}.json`)).default;
  current = next;
  document.documentElement.lang = next;
}

/** The interface text in the chosen language. `npm run translate` finds these calls. */
export const t = (text: string, values?: Record<string, string | number>) => fill(dictionary, text, values);

/** Like t, but the values can be bold text or icons. */
export const tx = (text: string, values: Record<string, ReactNode>) =>
  (dictionary[text] ?? text).split(/(\{\w+\})/).map((part, i) => createElement(Fragment, { key: i }, values[part.slice(1, -1)] ?? part));

/** Marks text that is translated later, where it is shown. */
export const later = (text: string) => text;
