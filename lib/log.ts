import { z } from "zod";
import { locale, type Language } from "./languages";

export type Entry = {
  habit: string;
  start: string | null;
  end: string | null;
  minutes: number | null;
  detail: string | null;
  difficulty: "easy" | "okay" | "hard" | null;
  remember: string | null;
  /** The day to bring "remember" back, as YYYY-MM-DD. */
  due: string | null;
  /** The habit's name in English, which picks its clay object. Only set in other languages. */
  english?: string | null;
};

/** A habit someone asked to start. No days and no weekly count means "whenever". */
export type NewHabit = { name: string; days: number[]; perWeek: number | null; minutes: number | null; tiny: string; english?: string | null };

export type TalkResult = { said: string; entries: Entry[]; habits: NewHabit[]; reply: string };

export type NudgeAction = "go" | "smaller" | "later" | "break" | "skip";
export type NudgeResult = { said: string | null; reply: string; action: NudgeAction };

const toMinutes = (time: string | null) => {
  const match = time?.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

/** Works out the length from the clock times, so the model never does the arithmetic. */
function withMinutes(entry: Entry): Entry {
  const start = toMinutes(entry.start);
  const end = toMinutes(entry.end);
  if (start === null || end === null || start === end) return entry;
  return { ...entry, minutes: (end - start + 1440) % 1440 };
}

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

/** Today as YYYY-MM-DD. A day ends at 3am, so late nights count for the day they belong to. */
export function today(now = new Date(), timeZone?: string) {
  return new Date(now.getTime() - 3 * 3_600_000).toLocaleDateString("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
}

/** Sunday to Saturday in another language. The short names, such as "सोम", also match the longer forms. */
function shortDays(language: Language) {
  const name = new Intl.DateTimeFormat(locale(language), { weekday: "short", timeZone: "UTC" });
  return DAYS.map((_, day) => name.format(new Date(Date.UTC(2023, 11, 31 + day))).replace(".", ""));
}

/** Turns "tomorrow", "friday", "in 3 days" or a date into YYYY-MM-DD. The model only repeats what was said. */
export function toDate(when: unknown, from: string, language: Language = "en") {
  if (typeof when !== "string") return null;
  const said = when.trim().toLowerCase();
  const start = new Date(`${from}T00:00:00Z`);
  const add = (days: number) => new Date(start.getTime() + days * 86_400_000).toISOString().slice(0, 10);
  if (said === "today" || said === "tonight") return from;
  if (said === "tomorrow") return add(1);
  if (said === "next week") return add(7);
  const inDays = said.match(/^in (\d{1,3}) days?$/);
  if (inDays) return add(Number(inDays[1]));
  const named = DAYS.indexOf(said.replace(/^(on|next|this) /, ""));
  const weekday = named >= 0 || language === "en" ? named : shortDays(language).findIndex((day) => said.includes(day));
  if (weekday >= 0) return add((weekday - start.getUTCDay() + 7) % 7 || 7);
  return /^\d{4}-\d{2}-\d{2}$/.test(said) && !Number.isNaN(Date.parse(said)) ? said : null;
}

/** Text that is trimmed, cut to length, and null when it is empty or missing. */
const text = (max: number) => z.string().trim().transform((value) => value.slice(0, max) || null).nullable().catch(null);
const name = z.string().trim().min(1).transform((value) => value.slice(0, 40));
const whole = (max: number) => z.number().positive().max(max).transform(Math.round).nullable().catch(null);
const clock = z.string().refine((value) => toMinutes(value) !== null).nullable().catch(null);
/** Drops the items that don't fit instead of failing the whole answer. */
const listOf = <T extends z.ZodType>(item: T) =>
  z.array(z.unknown()).catch([]).transform((items) => items.slice(0, 10).flatMap((raw) => { const parsed = item.safeParse(raw); return parsed.success ? [parsed.data as z.output<T>] : []; }));

const Reply = z.string().trim().min(1).transform((value) => value.slice(0, 200));

const Talk = z.object({
  reply: Reply,
  entries: listOf(z.object({
    habit: name, start: clock, end: clock, minutes: whole(1440), detail: text(120),
    difficulty: z.enum(["easy", "okay", "hard"]).nullable().catch(null), remember: text(100), when: text(40), english: text(40).optional(),
  })),
  new_habits: listOf(z.object({
    name, days: z.array(z.string()).nullable().catch(null), per_week: whole(7), minutes: whole(1440), tiny: text(60), english: text(40).optional(),
  })),
});

const Nudge = z.object({ reply: Reply, action: z.enum(["go", "smaller", "later", "break", "skip"]) });

function parse<T extends z.ZodType>(schema: T, content: unknown): z.output<T> | null {
  try {
    return schema.parse(JSON.parse(String(content)));
  } catch {
    return null;
  }
}

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const NAMES_A_DAY = /\b(sun|mon|tues|wednes|thurs|fri|satur)days?\b|\bweek(day|end)s?\b/i;

/** Whether they named the days themselves. */
const namesADay = (said: string, language: Language) => NAMES_A_DAY.test(said) || (language !== "en" && shortDays(language).some((day) => said.includes(day)));

/** Checks the model's answer against what was said. Returns null if it can't be used. */
export function readTalk(content: unknown, said: string, existing: string[], from: string, language: Language = "en"): Omit<TalkResult, "said"> | null {
  const data = parse(Talk, content);
  if (!data) return null;
  const known = new Set(existing.map((habit) => habit.toLowerCase()));

  const habits = data.new_habits.flatMap((habit): NewHabit[] => {
    const asked = habit.days ?? [];
    let days = [...new Set(asked.map((day) => DAYS.indexOf(day.toLowerCase())).filter((day) => day >= 0))].sort();
    let perWeek = habit.per_week;
    // The model sometimes lists habits you already have. Without a new plan, that must not replace the old one.
    if (!days.length && !perWeek && !asked.length && known.has(habit.name.toLowerCase())) return [];
    // "Four times a week" can come back as four made-up days. Keep the number, not the days.
    if (days.length && days.length < 7 && !namesADay(said, language)) {
      perWeek ??= days.length;
      days = [];
    }
    if (perWeek === 7 || (!days.length && !perWeek)) days = EVERY_DAY;
    return [{
      name: habit.name[0].toUpperCase() + habit.name.slice(1),
      days,
      perWeek: days.length ? null : perWeek,
      minutes: habit.minutes,
      tiny: habit.tiny ?? "Two minutes",
      english: habit.english,
    }];
  });
  return { reply: data.reply, habits, entries: data.entries.map(({ when, ...entry }) => withMinutes({ ...entry, due: entry.remember ? toDate(when, from, language) : null })) };
}

export const readNudge = (content: unknown) => parse(Nudge, content);
