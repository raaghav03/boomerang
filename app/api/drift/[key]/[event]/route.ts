import { eq } from "drizzle-orm";
import { start } from "workflow/api";
import { db } from "@/db";
import { people } from "@/db/schema";
import { drift } from "@/workflows/drift";

/**
 * The iPhone's Shortcuts app calls this when a distracting app opens or closes.
 * It answers GET so that setting it up takes a single pasted link.
 */
export async function GET(_: Request, { params }: RouteContext<"/api/drift/[key]/[event]">) {
  const { key, event } = await params;
  if (event !== "opened" && event !== "closed") return new Response("Unknown event", { status: 404 });
  const driftId = event === "opened" ? crypto.randomUUID() : null;
  const [person] = await db().update(people).set({ driftId, driftEvent: event, driftAt: new Date() }).where(eq(people.driftKey, key)).returning();
  if (!person) return new Response("This link no longer works. Copy a new one from Boomerang's settings.", { status: 404 });
  if (driftId) await start(drift, [person.id, driftId, person.saved.wait]);
  return new Response("ok");
}
