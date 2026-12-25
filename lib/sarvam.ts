import { SarvamAIClient } from "sarvamai";
import { LANGUAGES, type Language } from "./languages";
import { readNudge, readTalk, type Entry, type TalkResult } from "./log";

function client() {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error("SARVAM_API_KEY is missing");
  return new SarvamAIClient({ apiSubscriptionKey: key, timeoutInSeconds: 12, maxRetries: 1 });
}

/** Saaras: speech to text. "words" are names and terms it should listen for. */
export async function transcribe(audio: File, words: string[], language: Language) {
  const result = await client().speechToText.transcribe({ file: audio, model: "saaras:v4", mode: "transcribe", ...(language === "en" ? {} : { language_code: `${language}-IN` as const }), ...(words.length ? { keyterms: words } : {}) });
  return result.transcript.trim();
}

const INSTRUCTIONS = `You turn what someone says about their day into habit logs, and set up habits they want to start.
"entries": one for each separate thing they already did, including small things like calls. Plans are never entries.
"new_habits": one for each habit they want to start or keep doing regularly. A one-off plan such as "gym tomorrow" is not a habit. Something they already did is not a new habit. Never list existing habits unless they are changing the plan.
For a new habit: "days" is ["every day"], or a list of weekdays they named, or null. "per_week" is a number when they said how many times a week, and then "days" is null: never pick the days for them. If they said neither, use ["every day"]. "minutes" only if they said a length. "tiny" is a version so small it works on the worst day, such as "One page" or "Two minutes", at most 5 words.
Reuse an existing habit name only when it is truly the same activity. Reading a book is Read, not Study. Otherwise create a new short name.
Never invent times, amounts, details or notes. Use null for anything they did not say. Only fill start and end when they said clock times.
"difficulty": "hard" for words like tough, heavy or struggled; "easy" for easy or felt great; "okay" for fine. Otherwise null.
"remember": one phrase of at most 8 words worth bringing up next time: something to change, revise or look forward to, based only on what they said. Leave out the day and the words "next time". Otherwise null.
"when": the day they want it back, copied as "today", "tomorrow", a weekday such as "friday", "in 3 days" or "next week". Null if they did not say.
"detail": a few words on what they did, keeping any amounts they said, such as "10 pages" or "3k".
Answer only with JSON shaped like the examples.
"reply" is spoken aloud: one or two short, warm sentences under 100 characters. Praise something specific they did. If they only shared a plan or a new habit, cheer it on. Do not work out or mention how long something took unless they said the length. Never scold, and use no emoji.`;

type Answer = {
  entries?: (Omit<Entry, "due"> & { when: string | null })[];
  new_habits?: { name: string; days: string[] | null; per_week: number | null; minutes: number | null; tiny: string; english?: string }[];
  reply: string;
};
const example = (said: string, { entries = [], new_habits = [], reply }: Answer) => [
  { role: "user" as const, content: JSON.stringify({ existing_habits: [], they_said: said }) },
  { role: "assistant" as const, content: JSON.stringify({ entries, new_habits, reply }) },
];
const blank = { start: null, end: null, minutes: null, detail: null, difficulty: null, remember: null, when: null };

const EXAMPLES = [
  ...example("swam for half an hour, my breathing was off. then cooked dinner", {
    entries: [
      { ...blank, habit: "Swim", minutes: 30, detail: "Breathing was off", difficulty: "hard", remember: "Work on breathing" },
      { ...blank, habit: "Cook", detail: "Dinner" },
    ],
    reply: "Half an hour in the pool and a cooked dinner. Lovely evening.",
  }),
  ...example("bench press today, the weight was too much", {
    entries: [{ ...blank, habit: "Gym", detail: "Bench press", difficulty: "hard", remember: "Go lighter on bench press" }],
    reply: "You showed up and took on the bench press. That counts.",
  }),
  ...example("drew for a bit, left the face half done and I'm excited to finish it on sunday", {
    entries: [{ ...blank, habit: "Draw", detail: "Left the face half done", remember: "Finish the face you were excited about", when: "sunday" }],
    reply: "A half-done face is a great reason to come back.",
  }),
  ...example("guitar from 7 to 7:30 pm, new chords were easy", {
    entries: [{ ...blank, habit: "Guitar", start: "19:00", end: "19:30", detail: "New chords", difficulty: "easy" }],
    reply: "New chords already feeling easy. That's real progress.",
  }),
  ...example("I want to write every night, and swim three times a week for half an hour", {
    new_habits: [
      { name: "Write", days: ["every day"], per_week: null, minutes: null, tiny: "One sentence" },
      { name: "Swim", days: null, per_week: 3, minutes: 30, tiny: "Five minutes in the water" },
    ],
    reply: "Writing and swimming, love that mix. I'll help you come back to both.",
  }),
  ...example("going to paint tomorrow", { reply: "Painting tomorrow sounds great. Tell me how it goes." }),
];

/** English examples pull the answer towards English, so Hindi gets its own. */
const HINDI_EXAMPLES = [
  ...example("आज आधा घंटा तैराकी की, सांस फूल रही थी, रविवार को सांस पर ध्यान देना है", {
    entries: [{ ...blank, habit: "तैराकी", english: "Swim", minutes: 30, detail: "सांस फूल रही थी", difficulty: "hard", remember: "सांस पर ध्यान देना है", when: "sunday" }],
    reply: "आधा घंटा पानी में, बहुत बढ़िया। सांस भी धीरे-धीरे सध जाएगी।",
  }),
  ...example("रोज़ रात को डायरी लिखनी है और हफ्ते में दो बार योग करना है", {
    new_habits: [
      { name: "डायरी लिखना", english: "Journal", days: ["every day"], per_week: null, minutes: null, tiny: "एक लाइन" },
      { name: "योग", english: "Yoga", days: null, per_week: 2, minutes: null, tiny: "दो मिनट की स्ट्रेचिंग" },
    ],
    reply: "डायरी और योग, क्या बढ़िया जोड़ी है। दोनों पर साथ में लौटेंगे।",
  }),
];

type Message = { role: "system" | "user" | "assistant"; content: string };

/**
 * Sarvam 105B, answering in JSON. Tries twice if the answer can't be used.
 * JSON mode, not a strict schema: with a schema, 105B kept adding to text fields until it ran out of tokens.
 */
async function ask<T>(messages: Message[], read: (content: unknown) => T | null, maxTokens: number): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await client().chat.completionsV2({
      model: "sarvam-105b-conversations",
      max_tokens: maxTokens,
      messages,
      response_format: { type: "json_object" },
    });
    const answer = read(response.choices[0]?.message.content);
    if (answer) return answer;
  }
  throw new Error("Sarvam did not return a usable answer");
}

const inLanguage = (language: Language) => `everyday ${LANGUAGES[language].name}, in its own script, the way a friend talks. Keep English words people normally use, such as gym. Avoid verb forms that assume a man or a woman`;
const talkIn = (language: Language) => language === "en" ? "" : `
They use Boomerang in ${LANGUAGES[language].name}. The examples are in English, but write "reply", "detail", "remember", "tiny" and new habit names in ${inLanguage(language)}. "days", "when" and "difficulty" stay in English, exactly as described above.
Add "english" to every entry and new habit: its name in plain English, such as "Read" or "Gym".`;

/** A messy sentence to logs and new habits. */
export function understand(said: string, habits: string[], today: string, language: Language): Promise<Omit<TalkResult, "said">> {
  const question = { role: "user" as const, content: JSON.stringify({ existing_habits: habits, they_said: said }) };
  return ask([{ role: "system", content: INSTRUCTIONS + talkIn(language) }, ...EXAMPLES, ...(language === "hi" ? HINDI_EXAMPLES : []), question], (content) => readTalk(content, said, habits, today, language), language === "en" ? 800 : 1600);
}

const NUDGE = `You are Boomerang, a warm, slightly cheeky friend who helps someone come back to a habit when they drift to an app.
You get the habit, its tiny version, a note from last time (or null), the app they opened, and the chat so far. Write your next message.
Rules:
- At most two short sentences, under 110 characters in total. Plain words, no emoji.
- For the first message, use the note from last time if there is one, say it naturally, and end by asking if they are ready. Never invent a memory.
- Never scold, threaten, or mention losing a streak.
- If they are tired, busy or can't do it as planned, offer one smaller or different version that fits what they said.
- Offer something smaller only once. If they still say no, accept it kindly and stop.
"action" is what should happen now: "go" when they agree to start; "smaller" when you are offering a smaller version; "later" when they want to do it later; "break" when they are resting on purpose; "skip" when they decline today. For your first message use "go".
Answer only with JSON: {"reply": "...", "action": "..."}`;

const NUDGE_EXAMPLES: Message[] = [
  { role: "user", content: JSON.stringify({ habit: "Swim", tiny: "Five minutes in the water", note: "Work on breathing", app: "YouTube", chat: [] }) },
  { role: "assistant", content: JSON.stringify({ reply: "The pool's calling. You wanted to work on your breathing. Ready?", action: "go" }) },
  { role: "user", content: JSON.stringify({ habit: "Write", tiny: "One sentence", note: null, app: "a game", chat: ["You: Got a minute to write?", "Them: my brain is fried"] }) },
  { role: "assistant", content: JSON.stringify({ reply: "Fair. One sentence still counts. Want to do just that?", action: "smaller" }) },
  { role: "user", content: JSON.stringify({ habit: "Write", tiny: "One sentence", note: null, app: "a game", chat: ["You: One sentence still counts?", "Them: fine ok"] }) },
  { role: "assistant", content: JSON.stringify({ reply: "Love it. Tell me how it went after.", action: "go" }) },
  { role: "user", content: JSON.stringify({ habit: "Swim", tiny: "Five minutes in the water", note: null, app: "Instagram", chat: ["You: Ready for a swim?", "Them: just let me chill for a bit"] }) },
  { role: "assistant", content: JSON.stringify({ reply: "Enjoy it, you've earned a breather. I'll leave you to it.", action: "break" }) },
];

/** The next message in a nudge conversation. */
export function nudge({ language, ...context }: { language: Language; habit: string; tiny: string; note: string | null; app: string; chat: string[] }) {
  return ask([{ role: "system", content: language === "en" ? NUDGE : `${NUDGE}\nThe examples are in English, but write "reply" in ${inLanguage(language)}.` }, ...NUDGE_EXAMPLES, { role: "user", content: JSON.stringify(context) }], readNudge, language === "en" ? 200 : 500);
}

/** Bulbul: text to speech, as base64 MP3. */
export async function speak(text: string, language: Language) {
  const result = await client().textToSpeech.convert({
    text: text.slice(0, 300),
    language_code: `${language}-IN` as const,
    model: "bulbul:v4-flash",
    output_audio_codec: "mp3",
  });
  return result.audios[0] ?? null;
}
