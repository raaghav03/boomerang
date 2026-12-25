import { useSyncExternalStore } from "react";
import { copyToServer, forget } from "./account";
import { addDays, weekday, type Habit, type Log } from "./habits";
import { today, type Entry, type NewHabit } from "./log";
import type { Saved } from "./saved";

export type State = { habits: Habit[]; logs: Log[]; comebacks: number; words: string[]; apps: string[]; wait: Saved["wait"]; example: boolean };

const KEY = "boomerang";
const EMPTY: State = { habits: [], logs: [], comebacks: 0, words: [], apps: ["Instagram", "YouTube"], wait: 300, example: false };
const listeners = new Set<() => void>();
let state: State | null = null;

const id = () => crypto.randomUUID();

const read = () => (state ??= load());

/** Sends anything the server missed last time. */
export const sync = () => copyToServer(read, 0);

function load(): State {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return { ...EMPTY, ...JSON.parse(saved) };
    return fromFirstVersion() ?? EMPTY;
  } catch {
    return EMPTY;
  }
}

/** Brings over logs saved by the first version of the app. */
function fromFirstVersion(): State | null {
  const old: (Entry & { id: string; at: string })[] = JSON.parse(localStorage.getItem("boomerang-logs") ?? "[]");
  if (!old.length) return null;
  const words: string[] = JSON.parse(localStorage.getItem("boomerang-words") ?? "[]");
  let next: State = { ...EMPTY, words };
  for (const { at, ...entry } of [...old].reverse()) next = addEntries(next, [entry], today(new Date(at))).state;
  return next;
}

export function update(change: (current: State) => State) {
  state = change(state ?? load());
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((listener) => listener());
  copyToServer(read);
}

/** Null until the browser has loaded what was saved. */
export function useStore() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => (state ??= load()),
    () => null,
  );
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function addHabit(current: State, habit: NewHabit, created = today()): { state: State; habit: Habit } {
  const existing = current.habits.find((h) => same(h.name, habit.name));
  const saved: Habit = existing ? { ...existing, ...habit, name: existing.name } : { ...habit, id: id(), color: current.habits.length, created };
  const habits = existing ? current.habits.map((h) => (h.id === saved.id ? saved : h)) : [...current.habits, saved];
  return { state: { ...current, habits }, habit: saved };
}

/** Saves logs. Something new is kept without a plan, so it never nags you. */
function addEntries(current: State, entries: Entry[], day: string) {
  const logs: Log[] = [];
  for (const entry of entries) {
    let habit = current.habits.find((h) => same(h.name, entry.habit));
    if (!habit) ({ state: current, habit } = addHabit(current, { name: entry.habit, days: [], perWeek: null, minutes: null, tiny: "Two minutes" }, day));
    logs.push({ ...entry, id: id(), habitId: habit.id, day });
  }
  return { state: { ...current, logs: [...logs, ...current.logs] }, logs };
}

/** Saves everything from one recording, and returns what was saved so it can be undone. */
export function saveTalk(entries: Entry[], habits: NewHabit[]) {
  const before = state ?? load();
  let next = before;
  const saved: Habit[] = [];
  for (const habit of habits) {
    const added = addHabit(next, habit);
    next = added.state;
    saved.push(added.habit);
  }
  const added = addEntries(next, entries, today());
  update(() => added.state);
  return { logs: added.logs, habits: saved, undo: () => update((now) => ({ ...now, habits: before.habits, logs: before.logs })) };
}

const words = (text: string) => text.match(/[\p{L}\p{N}+#.-]*\p{L}[\p{L}\p{N}+#-]*/gu) ?? [];

/** Saves a correction, and listens for any new words in it from now on. */
export function editLog(logId: string, change: Partial<Entry>) {
  update((current) => {
    const log = current.logs.find((item) => item.id === logId);
    if (!log) return current;
    const next = { ...log, ...change };
    const before = new Set(words(`${log.detail ?? ""} ${log.remember ?? ""}`));
    const learned = words(`${next.detail ?? ""} ${next.remember ?? ""}`).filter((word) => word.length > 1 && !before.has(word));
    return { ...current, logs: current.logs.map((item) => (item.id === logId ? next : item)), words: [...new Set([...learned, ...current.words])].slice(0, 40) };
  });
}

export const removeLog = (logId: string) => update((now) => ({ ...now, logs: now.logs.filter((log) => log.id !== logId) }));
export const editHabit = (habitId: string, change: Partial<NewHabit>) => update((now) => ({ ...now, habits: now.habits.map((h) => (h.id === habitId ? { ...h, ...change } : h)) }));
export const removeHabit = (habitId: string) => update((now) => ({ ...now, habits: now.habits.filter((h) => h.id !== habitId), logs: now.logs.filter((log) => log.habitId !== habitId) }));
export const comeBack = () => update((now) => ({ ...now, comebacks: now.comebacks + 1 }));
export const toggleApp = (app: string) => update((now) => ({ ...now, apps: now.apps.includes(app) ? now.apps.filter((a) => a !== app) : [...now.apps, app] }));

export const setWait = (wait: Saved["wait"]) => update((now) => ({ ...now, wait }));

/** Goes back to an empty app, but stays signed in so notifications keep working. */
export function startFresh() {
  localStorage.removeItem("boomerang-logs");
  localStorage.removeItem("boomerang-words");
  update((now) => ({ ...EMPTY, wait: now.wait, apps: now.apps }));
}

/** Deletes everything, here and on the server. */
export async function clearAll() {
  await forget();
  for (const key of ["boomerang", "boomerang-logs", "boomerang-words"]) localStorage.removeItem(key);
  state = EMPTY;
  listeners.forEach((listener) => listener());
}

/** A made-up month, so anyone can see the app in use without waiting for one. */
export function loadExample() {
  const now = today();
  const created = addDays(now, -34);
  const every = [0, 1, 2, 3, 4, 5, 6];
  const habit = (name: string, color: number, plan: Partial<NewHabit>): Habit => ({ id: name, name, color, created, days: [], perWeek: null, minutes: null, tiny: "", ...plan });
  const habits = [
    habit("Gym", 0, { perWeek: 4, minutes: 40, tiny: "Ten minutes at home" }),
    habit("Read", 1, { days: every, tiny: "One page" }),
    habit("Call family", 2, { days: every, tiny: "A two-minute call" }),
    habit("Study", 3, { days: [1, 2, 3, 4, 5], minutes: 60, tiny: "One question" }),
  ];
  const logs: Log[] = [];
  const add = (habitId: string, ago: number, entry: Partial<Entry> = {}) =>
    logs.push({ id: id(), habitId, habit: habitId, day: addDays(now, -ago), start: null, end: null, minutes: null, detail: null, difficulty: null, remember: null, due: null, ...entry });
  add("Call family", 0, { detail: "Mum and dad" });
  add("Gym", 1, { minutes: 40, detail: "Legs, squats were too heavy", difficulty: "hard", remember: "Go lighter on squats" });
  add("Study", 1, { minutes: 90, detail: "DSA, two questions", difficulty: "hard", remember: "Revise the two DSA questions" });
  add("Read", 1, { detail: "12 pages", remember: "Pick up at the good bit" });
  for (let ago = 2; ago <= 34; ago++) {
    const day = weekday(addDays(now, -ago));
    if ([1, 3, 5, 6].includes(day)) add("Gym", ago, { minutes: ago % 9 === 0 ? 10 : 45, detail: ["Push", "Pull", "Legs"][ago % 3] });
    if (![9, 17, 18, 27].includes(ago)) add("Read", ago, { detail: `${6 + (ago % 9)} pages` });
    if (![13, 24].includes(ago)) add("Call family", ago);
    if (day > 0 && day < 6 && ![8, 15, 22].includes(ago)) add("Study", ago, { minutes: ago % 6 === 0 ? 20 : 75, detail: "DSA" });
  }
  update((current) => ({ ...current, habits, logs, comebacks: 23, example: true }));
}
