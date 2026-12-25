import { createHash, randomBytes } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { people, spending } from "@/db/schema";

export const newKey = () => randomBytes(24).toString("base64url");
export const hash = (key: string) => createHash("sha256").update(key).digest("hex");

/** The person making this request, or null. */
export async function whoIs(request: Request) {
  const key = request.headers.get("authorization")?.match(/^Bearer ([\w-]{32})$/)?.[1];
  if (!key) return null;
  return (await db().select().from(people).where(eq(people.keyHash, hash(key))))[0] ?? null;
}

const PER_PERSON = 1500; // ₹15 a day, about 50 voice logs
const EVERYONE = 10000; // ₹100 a day across the whole app

/** Counts the cost of a Sarvam call before making it. Returns an answer to send back if it isn't allowed. */
export async function charge(request: Request, paise: number) {
  const person = await whoIs(request);
  if (!person) return Response.json({ error: "Please reload the page and try again." }, { status: 401 });
  const day = new Date().toISOString().slice(0, 10);
  const totals = await db()
    .insert(spending)
    .values([{ day, who: person.id, paise }, { day, who: "everyone", paise }])
    .onConflictDoUpdate({ target: [spending.day, spending.who], set: { paise: sql`${spending.paise} + excluded.paise` } })
    .returning();
  const over = totals.some((row) => row.paise > (row.who === "everyone" ? EVERYONE : PER_PERSON));
  return over ? Response.json({ error: "That's all the talking I can do today. I'll be back tomorrow." }, { status: 429 }) : null;
}
