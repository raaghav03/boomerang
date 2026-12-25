import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { people } from "@/db/schema";
import { hash, newKey, whoIs } from "@/lib/people";
import { pushKeys } from "@/lib/push";
import { Saved } from "@/lib/saved";

const timezone = z.string().refine((zone) => {
  try {
    return !!new Intl.DateTimeFormat("en", { timeZone: zone });
  } catch {
    return false;
  }
});
const Body = z.object({ saved: Saved, timezone });
const lost = () => Response.json({ error: "I don't know this device." }, { status: 401 });

async function read(request: Request) {
  const text = await request.text();
  if (text.length > 1_500_000) return null;
  try {
    return Body.parse(JSON.parse(text));
  } catch {
    return null;
  }
}

/** A new device. Returns its secrets, which are only ever shown here. */
export async function POST(request: Request) {
  const body = await read(request);
  if (!body) return Response.json({ error: "That didn't look right." }, { status: 400 });
  const key = newKey();
  const driftKey = newKey();
  await db().insert(people).values({ keyHash: hash(key), driftKey, ...body });
  return Response.json({ key, driftKey });
}

export async function GET(request: Request) {
  const person = await whoIs(request);
  if (!person) return lost();
  return Response.json({ notifications: !!person.push, driftEvent: person.driftEvent, driftAt: person.driftAt, publicKey: (await pushKeys()).publicKey });
}

export async function PUT(request: Request) {
  const [person, body] = [await whoIs(request), await read(request)];
  if (!person) return lost();
  if (!body) return Response.json({ error: "That didn't look right." }, { status: 400 });
  await db().update(people).set(body).where(eq(people.id, person.id));
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const person = await whoIs(request);
  if (person) await db().delete(people).where(eq(people.id, person.id));
  return Response.json({ ok: true });
}
