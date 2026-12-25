// Writes lang/*.json. Only text that is new gets translated, so fixes made by hand are kept.
// npm run translate            every language
// npm run translate hi ta      only these
// npm run translate -- --count shows how much there is to do, without calling Sarvam
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { SarvamAIClient } from "sarvamai";
import { CODES, LANGUAGES, toLanguage, type Dictionary, type Language } from "../lib/languages.ts";

const args = process.argv.slice(2);
const chosen = args.map(toLanguage).filter((code) => code !== "en");
const languages = chosen.length ? chosen : CODES.filter((code) => code !== "en");

const files = ["app", "components", "lib", "workflows"].flatMap((folder) => readdirSync(folder, { recursive: true }).map((file) => `${folder}/${file}`)).filter((file) => /\.tsx?$/.test(file));
const texts = [...new Set(files.flatMap((file) =>
  [...readFileSync(file, "utf8").matchAll(/(?:\b(?:t|tx|later|say|fail)\(\s*|\berror: )("(?:[^"\\]|\\.)+")/g)].map((match) => JSON.parse(match[1]) as string)))].sort();

const client = new SarvamAIClient({ apiSubscriptionKey: process.env.SARVAM_API_KEY!, timeoutInSeconds: 60, maxRetries: 3 });
const slots = (text: string) => [...text.matchAll(/\{\w+\}/g)].map((match) => match[0]).sort().join();

/** Runs a few at a time, to stay under Sarvam's limits. */
async function each<T, R>(items: T[], atOnce: number, run: (item: T) => Promise<R>) {
  const results: R[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: atOnce }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await run(items[i]);
    }
  }));
  return results;
}

/** Splits text into requests of up to 15 lines, because Sarvam limits how many requests we can make. */
function groupsOf<T>(items: T[], size: number) {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, i * size + size));
}

/** Sarvam Translate, one text per line. Slots become {1}, {2}, because it translates the words inside them. */
async function draft(texts: string[], language: Language): Promise<string[]> {
  const names = texts.map((text) => [...text.matchAll(/\{\w+\}/g)].map((match) => match[0]));
  const input = texts.map((text, line) => names[line].reduce((now, name, i) => now.replace(name, `{${i + 1}}`), text)).join("\n");
  const result = await client.text.translate({ input, source_language_code: "en-IN", target_language_code: `${language}-IN` as "hi-IN", model: "sarvam-translate:v1" });
  const lines = result.translated_text.trim().split(/\n+/);
  if (lines.length !== texts.length) {
    if (texts.length === 1) return [lines.join(" ")];
    const half = Math.ceil(texts.length / 2);
    return [...(await draft(texts.slice(0, half), language)), ...(await draft(texts.slice(half), language))];
  }
  return lines.map((line, i) => names[i].reduce((now, name, n) => now.replace(`{${n + 1}}`, name), line.trim()));
}

const rules = (language: Language) => `You polish the ${LANGUAGES[language].name} text of Boomerang, a warm phone app that helps people keep habits and come back when they drift off into apps like Instagram.
You get a list of items with the English text and a draft translation. Return the best text for each, in everyday spoken ${LANGUAGES[language].name} in its own script.
- Keep the exact meaning of the English. Fix drafts that are wrong, stiff or bookish.
- Friendly and polite, the way a good app speaks to a grown-up.
- Never assume the person is a man or a woman. Reword to avoid verb forms that show it.
- Never write both forms with a slash. The app itself has no gender either, so avoid "I" with a gendered verb.
- Only end with a full stop if the English does. Always use the polite "you".
- Keep gym words such as push, pull and legs as people say them.
- Short: buttons and labels must stay about as short as the English.
- Use the common English word in ${LANGUAGES[language].name} script when people normally say it, such as app, link, minute, gym.
- "drift" means getting lost in an app and losing track of time. "Nudge" is a gentle reminder. A "comeback" is one time someone returned to their habit. "Tiny version" is the smallest form of a habit. "I" is the app, except in "I'm drifting", "I'm tired" and "On a break", which the person says.
- Copy anything in curly brackets, such as {name}, exactly. Never translate Boomerang, iPhone or Sarvam.
Answer only with JSON: {"1": "...", "2": "..."} using the same numbers.`;

/** Sarvam 105B fixes tone and meaning, a few lines at a time. */
async function polish(items: { text: string; draft: string }[], language: Language): Promise<string[]> {
  const list = Object.fromEntries(items.map((item, i) => [i + 1, { english: item.text, draft: item.draft }]));
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await client.chat.completionsV2({
      model: "sarvam-105b-conversations", max_tokens: 4000, response_format: { type: "json_object" },
      messages: [{ role: "system", content: rules(language) }, { role: "user", content: JSON.stringify(list) }],
    });
    try {
      const answer = JSON.parse(String(response.choices[0]?.message.content));
      return items.map((item, i) => {
        const better = answer[i + 1];
        return typeof better === "string" && better.trim() && slots(better) === slots(item.text) ? better.trim() : item.draft;
      });
    } catch {}
  }
  return items.map((item) => item.draft);
}

for (const language of languages) {
  const path = `lang/${language}.json`;
  const saved: Dictionary = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
  const missing = texts.filter((text) => !saved[text]);
  const letters = missing.join("").length;
  console.log(`${LANGUAGES[language].name}: ${missing.length} new of ${texts.length}, ${letters} characters, about ₹${(letters * 0.002).toFixed(1)}`);
  if (args.includes("--count") || !missing.length) continue;

  const groups = await each(groupsOf(missing, 15), 3, async (group) => {
    const drafts = await draft(group, language);
    return polish(group.map((text, i) => ({ text, draft: drafts[i] })), language);
  });
  const polished = groups.flat();
  missing.forEach((text, i) => (saved[text] = polished[i]));
  const broken = missing.filter((text) => slots(text) !== slots(saved[text]));
  for (const text of broken) delete saved[text]; // Stays in English until it is fixed.
  if (broken.length) console.log("  Needs a hand:", broken);
  writeFileSync(path, `${JSON.stringify(Object.fromEntries(texts.filter((text) => saved[text]).map((text) => [text, saved[text]])), null, 2)}\n`);
}
