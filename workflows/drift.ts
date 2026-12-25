import { and, eq } from "drizzle-orm";
import { sleep } from "workflow";
import { db } from "@/db";
import { people } from "@/db/schema";
import { wordsFor } from "@/lang";
import { memory, nextUp, nudgeLine } from "@/lib/habits";
import { fill } from "@/lib/languages";
import { today } from "@/lib/log";
import { push } from "@/lib/push";

/** Waits, then nudges if they are still in the app. */
export async function drift(personId: string, driftId: string, seconds: number) {
  "use workflow";
  await sleep(`${seconds}s`);
  return nudge(personId, driftId);
}

async function nudge(personId: string, driftId: string) {
  "use step";
  const [person] = await db().select().from(people).where(and(eq(people.id, personId), eq(people.driftId, driftId)));
  if (!person) return "They left in time";
  if (!person.push) return "Notifications are off";
  const { habits, logs, apps, wait, language } = person.saved;
  const t = (text: string, values?: Record<string, string | number>) => fill(wordsFor(language), text, values);
  const day = today(new Date(), person.timezone);
  const habit = nextUp(habits, logs, day);
  if (!habit) return "Nothing left to do today";
  const count = person.nudgeDay === day ? person.nudgeCount : 0;
  // Three a day, so it stays welcome. The short test setting allows more.
  if (count >= (wait === 20 ? 20 : 3)) return "Enough nudges for today";

  // Cleared first, so a retry can't nudge twice for the same drift.
  const [claimed] = await db().update(people).set({ driftId: null, nudgeDay: day, nudgeCount: count + 1 }).where(and(eq(people.id, personId), eq(people.driftId, driftId))).returning({ id: people.id });
  if (!claimed) return "They left in time";
  const sent = await push(personId, person.push, { title: "Boomerang", body: nudgeLine(habit, memory(habit, logs, day), apps.length === 1 ? t(apps[0]) : t("Scrolling"), t) });
  return sent ? "Nudged" : "The device no longer accepts notifications";
}
nudge.maxRetries = 0;
