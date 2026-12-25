import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { people } from "@/db/schema";
import { wordsFor } from "@/lang";
import { fill } from "@/lib/languages";
import { whoIs } from "@/lib/people";
import { push } from "@/lib/push";

/** Only real notification services, so this can't be used to call other addresses. */
const SERVICES = /^https:\/\/(web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[\w-]+\.notify\.windows\.com)\//;
const Subscription = z.object({ endpoint: z.string().max(1000).regex(SERVICES), keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }) });

/** Turns notifications on for this device and sends one straight away, to show it works. */
export async function POST(request: Request) {
  const person = await whoIs(request);
  if (!person) return Response.json({ error: "I don't know this device." }, { status: 401 });
  const subscription = Subscription.safeParse(await request.json().catch(() => null));
  if (!subscription.success) return Response.json({ error: "This browser's notifications aren't supported." }, { status: 400 });
  const t = (text: string) => fill(wordsFor(person.saved.language), text);
  try {
    await db().update(people).set({ push: subscription.data }).where(eq(people.id, person.id));
    if (!(await push(person.id, subscription.data, { title: "Boomerang", body: t("I can reach you here. Tap to see a nudge.") }))) throw new Error("The device refused it");
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Notification failed", error);
    return Response.json({ error: "The notification didn't go through. Try again?" }, { status: 502 });
  }
}
