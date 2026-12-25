export type Entry = {
  habit: string;
  start: string | null;
  end: string | null;
  minutes: number | null;
  detail: string | null;
  difficulty: "easy" | "okay" | "hard" | null;
  remember: string | null;
};

export type TalkResult = { said: string; entries: Entry[]; reply: string; audio: string | null };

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

const text = (value: unknown, max: number) => (typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null);

/** Checks the model's answer field by field. Returns null if it can't be used. */
export function readLog(content: unknown): { entries: Entry[]; reply: string } | null {
  if (typeof content !== "string") return null;
  let data;
  try {
    data = JSON.parse(content);
  } catch {
    return null;
  }
  const reply = text(data?.reply, 200);
  if (!reply || !Array.isArray(data.entries)) return null;

  const entries: Entry[] = [];
  for (const raw of data.entries.slice(0, 10)) {
    const habit = text(raw?.habit, 40);
    if (!habit) continue;
    const time = (value: unknown) => (toMinutes(text(value, 5)) === null ? null : text(value, 5));
    entries.push(
      withMinutes({
        habit,
        start: time(raw.start),
        end: time(raw.end),
        minutes: Number.isFinite(raw.minutes) && raw.minutes > 0 && raw.minutes <= 1440 ? Math.round(raw.minutes) : null,
        detail: text(raw.detail, 120),
        difficulty: ["easy", "okay", "hard"].includes(raw.difficulty) ? raw.difficulty : null,
        remember: text(raw.remember, 100),
      }),
    );
  }
  return { entries, reply };
}
