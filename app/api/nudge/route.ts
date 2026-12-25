import { z } from "zod";
import { CODES } from "@/lib/languages";
import type { NudgeResult } from "@/lib/log";
import { charge } from "@/lib/people";
import { nudge, transcribe } from "@/lib/sarvam";

const Context = z.object({
  language: z.enum(CODES).default("en"),
  habit: z.string().min(1).max(40),
  tiny: z.string().max(120),
  note: z.string().max(120).nullable(),
  app: z.string().max(40),
  chat: z.array(z.string().max(300)).max(12),
});
const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Takes the chat so far plus a recording or some text, and returns Boomerang's next message. */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  let context;
  try {
    context = Context.parse(JSON.parse(String(form?.get("context"))));
  } catch {
    return fail("That nudge didn't make sense.", 400);
  }
  const audio = form?.get("audio");
  const text = form?.get("text");
  if (audio instanceof File && audio.size > 4_000_000) return fail("That recording is too long.", 413);

  try {
    const stop = await charge(request, audio instanceof File ? 30 : 8);
    if (stop) return stop;
    let said: string | null = null;
    if (audio instanceof File || typeof text === "string") {
      said = audio instanceof File ? await transcribe(audio, [context.habit], context.language) : String(text).trim().slice(0, 280);
      if (!said) return fail("I didn't catch that. Try again?", 422);
      context.chat.push(`Them: ${said.slice(0, 280)}`);
    }
    return Response.json({ said, ...(await nudge(context)) } satisfies NudgeResult);
  } catch (error) {
    console.error("Nudge failed", error);
    return fail("I lost my train of thought. Try again?", 502);
  }
}
