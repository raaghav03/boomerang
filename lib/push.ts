import { eq } from "drizzle-orm";
import { generateVAPIDKeys, sendNotification, WebPushError, type PushSubscription } from "web-push";
import { db } from "@/db";
import { people, settings } from "@/db/schema";

type Keys = { publicKey: string; privateKey: string };

/** The keys that sign notifications. Made once, then kept in the database. */
export async function pushKeys(): Promise<Keys> {
  const find = () => db().select().from(settings).where(eq(settings.name, "push-keys"));
  let [row] = await find();
  if (!row) {
    await db().insert(settings).values({ name: "push-keys", value: generateVAPIDKeys() }).onConflictDoNothing();
    [row] = await find();
  }
  return row.value as Keys;
}

/** Sends a notification. Returns false, and forgets the device, if it no longer accepts them. */
export async function push(personId: string, to: PushSubscription, message: { title: string; body: string }) {
  const keys = await pushKeys();
  const site = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "example.com"}`;
  try {
    await sendNotification(to, JSON.stringify(message), { TTL: 120, urgency: "high", vapidDetails: { subject: site, ...keys } });
    return true;
  } catch (error) {
    if (!(error instanceof WebPushError) || ![404, 410].includes(error.statusCode)) throw error;
    await db().update(people).set({ push: null }).where(eq(people.id, personId));
    return false;
  }
}
