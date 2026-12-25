import { SarvamAIClient } from "sarvamai";
import { readLog, type Entry } from "./log";

function client() {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error("SARVAM_API_KEY is missing");
  return new SarvamAIClient({ apiSubscriptionKey: key, timeoutInSeconds: 12, maxRetries: 1 });
}

/** Saaras: speech to text. */
export async function transcribe(audio: File) {
  const result = await client().speechToText.transcribe({ file: audio, model: "saaras:v4", mode: "transcribe" });
  return result.transcript.trim();
}

const INSTRUCTIONS = `You turn what someone says about their day into habit logs.
Return one entry for each separate thing they already did, including small things like calls. If they only talk about plans, return no entries.
Reuse an existing habit name only when it is truly the same activity. Reading a book is Read, not Study. Otherwise create a new short name.
Never invent times, amounts, details or notes. Use null for anything they did not say. Only fill start and end when they said clock times.
"difficulty": "hard" for words like tough, heavy or struggled; "easy" for easy or felt great; "okay" for fine. Otherwise null.
"remember": one phrase of at most 8 words worth bringing up next time: something to change, revise or look forward to, based only on what they said. Otherwise null.
"detail": a few words on what they did, keeping any amounts they said, such as "10 pages" or "3k".
Answer only with JSON shaped like the examples.
"reply" is spoken aloud: one or two short, warm sentences under 100 characters. Praise something specific they did. If they only shared a plan, cheer it on. Do not work out or mention how long something took unless they said the length. Never scold, and use no emoji.`;

const example = (said: string, answer: { entries: Entry[]; reply: string }) => [
  { role: "user" as const, content: JSON.stringify({ existing_habits: [], they_said: said }) },
  { role: "assistant" as const, content: JSON.stringify(answer) },
];
const blank = { start: null, end: null, minutes: null, detail: null, difficulty: null, remember: null };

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
  ...example("drew for a bit, left the face half done and I'm excited to finish it", {
    entries: [{ ...blank, habit: "Draw", detail: "Left the face half done", remember: "Finish the face you were excited about" }],
    reply: "A half-done face is a great reason to come back.",
  }),
  ...example("guitar from 7 to 7:30 pm, new chords were easy", {
    entries: [{ ...blank, habit: "Guitar", start: "19:00", end: "19:30", detail: "New chords", difficulty: "easy" }],
    reply: "New chords already feeling easy. That's real progress.",
  }),
  ...example("going to paint tomorrow", { entries: [], reply: "Painting tomorrow sounds great. Tell me how it goes." }),
];

/** Sarvam 105B: messy sentence to structured logs. */
export async function understand(said: string, habits: string[]): Promise<{ entries: Entry[]; reply: string }> {
  const messages = [
    { role: "system" as const, content: INSTRUCTIONS },
    ...EXAMPLES,
    { role: "user" as const, content: JSON.stringify({ existing_habits: habits, they_said: said }) },
  ];
  // JSON mode, not a strict schema: with a schema, 105B kept adding to "remember" until it ran out of tokens.
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await client().chat.completionsV2({
      model: "sarvam-105b-conversations",
      max_tokens: 700,
      messages,
      response_format: { type: "json_object" },
    });
    const log = readLog(response.choices[0]?.message.content);
    if (log) return log;
  }
  throw new Error("Sarvam did not return a usable log");
}

/** Bulbul: text to speech, as base64 MP3. */
export async function speak(text: string) {
  const result = await client().textToSpeech.convert({
    text: text.slice(0, 300),
    language_code: "en-IN",
    model: "bulbul:v4-flash",
    output_audio_codec: "mp3",
  });
  return result.audios[0] ?? null;
}
