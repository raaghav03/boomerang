import { today, type Entry, type NewHabit } from "./log";

export type Habit = NewHabit & { id: string; color: number; created: string };
export type Log = Entry & { id: string; habitId: string; day: string };
export type Mark = "done" | "tiny" | "missed" | "rest" | "open";

export const COLORS = [
  { solid: "#ff5a1f", soft: "#ffe4d6", text: "#a8370a" },
  { solid: "#3b6cf6", soft: "#dde6ff", text: "#1f45b8" },
  { solid: "#17a34a", soft: "#d5f3de", text: "#0b6a30" },
  { solid: "#8b4df0", soft: "#eaddff", text: "#6229b8" },
  { solid: "#ee3f86", soft: "#ffdce9", text: "#ab1a57" },
  { solid: "#e2a100", soft: "#fff0c4", text: "#7a5200" },
];
export const colorOf = (habit: Habit) => COLORS[habit.color % COLORS.length];

const at = (day: string) => new Date(`${day}T00:00:00Z`);
export const addDays = (day: string, count: number) => new Date(at(day).getTime() + count * 86_400_000).toISOString().slice(0, 10);
export const weekday = (day: string) => at(day).getUTCDay();
export const startOfWeek = (day: string) => addDays(day, -((weekday(day) + 6) % 7));
export const format = (day: string, options: Intl.DateTimeFormatOptions) => at(day).toLocaleDateString("en", { ...options, timeZone: "UTC" });

const logsOf = (habit: Habit, logs: Log[]) => logs.filter((log) => log.habitId === habit.id);
const inWeek = (habit: Habit, logs: Log[], day: string) => {
  const from = startOfWeek(day);
  return new Set(logsOf(habit, logs).map((log) => log.day).filter((d) => d >= from && d <= addDays(from, 6))).size;
};

/** What a day looks like for a habit. A short session is "tiny", which still counts. */
export function mark(habit: Habit, logs: Log[], day: string): Mark {
  const done = logsOf(habit, logs).filter((log) => log.day === day);
  if (done.length) {
    const minutes = done.reduce((sum, log) => sum + (log.minutes ?? 0), 0);
    return habit.minutes && minutes && minutes < habit.minutes ? "tiny" : "done";
  }
  if (!habit.days.includes(weekday(day)) || day < habit.created) return "rest";
  return day >= today() ? "open" : "missed";
}

/** Planned days in a row. Rest days never break it, and today only counts once it's done. */
export function streak(habit: Habit, logs: Log[], from = today()) {
  const own = logsOf(habit, logs);
  const first = own.reduce((min, log) => (log.day < min ? log.day : min), from);
  const done = new Set(own.map((log) => log.day));
  let count = 0;

  if (habit.perWeek) {
    // For "4 times a week", every session counts until a finished week falls short.
    for (let week = startOfWeek(from); addDays(week, 6) >= first; week = addDays(week, -7)) {
      const sessions = inWeek(habit, logs, week);
      const finished = week !== startOfWeek(from);
      const full = habit.created <= week;
      if (finished && full && sessions < habit.perWeek) break;
      count += sessions;
    }
    return count;
  }
  for (let day = from; day >= first; day = addDays(day, -1)) {
    if (done.has(day)) count++;
    else if (day !== from && habit.days.includes(weekday(day))) break;
  }
  return count;
}

export function best(habit: Habit, logs: Log[]) {
  return Math.max(0, ...[...new Set(logsOf(habit, logs).map((log) => log.day))].map((day) => streak(habit, logs, day)));
}

/** Whether a habit still needs doing today. */
export function isOpen(habit: Habit, logs: Log[], day = today()) {
  if (logs.some((log) => log.habitId === habit.id && log.day === day)) return false;
  return habit.perWeek ? inWeek(habit, logs, day) < habit.perWeek : habit.days.includes(weekday(day));
}

/** This week's progress, or null for a habit with no plan. */
export function week(habit: Habit, logs: Log[]) {
  const target = habit.perWeek ?? habit.days.length;
  return target ? { done: inWeek(habit, logs, today()), target } : null;
}

/** The note from the latest log that is ready to come back. */
export function memory(habit: Habit, logs: Log[], day = today()) {
  const latest = logsOf(habit, logs).filter((log) => log.day < day || log.due === day).sort((a, b) => b.day.localeCompare(a.day))[0];
  return latest?.remember && (!latest.due || latest.due <= day) ? latest.remember : null;
}

/** The one thing to do next: something with a note waiting comes first. */
export function nextUp(habits: Habit[], logs: Log[], day = today()) {
  const open = habits.filter((habit) => isOpen(habit, logs, day));
  return open.find((habit) => memory(habit, logs, day)) ?? open[0] ?? null;
}

/** What the notification says. */
export const nudgeLine = (habit: Habit, note: string | null, app: string) => `${app} can wait. ${note ? `${habit.name}: ${note[0].toLowerCase()}${note.slice(1)}?` : `${habit.name} is next.`}`;

const SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function schedule(habit: NewHabit) {
  if (habit.perWeek) return habit.perWeek === 1 ? "Once a week" : `${habit.perWeek} times a week`;
  if (habit.days.length === 7) return "Every day";
  if (!habit.days.length) return "Whenever you like";
  if (habit.days.join() === "1,2,3,4,5") return "Weekdays";
  return [...habit.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((day) => SHORT[day]).join(", ");
}
