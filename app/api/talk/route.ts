import type { TalkResult } from "@/lib/log";
import { speak, transcribe, understand } from "@/lib/sarvam";

const MAX_AUDIO = 4_000_000;
const fail = (error: string, status: number) => Response.json({ error }, { status });

function readHabits(value: FormDataEntryValue | null) {
  try {
    const list: unknown = JSON.parse(String(value ?? "[]"));
    return Array.isArray(list) ? list.filter((h) => typeof h === "string").slice(0, 30).map((h) => h.slice(0, 60)) : [];
  } catch {
    return [];
  }
}

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  if (!form) return fail("Send a recording or some text.", 400);

  const audio = form.get("audio");
  const text = form.get("text");
  if (audio instanceof File && audio.size > MAX_AUDIO) return fail("That recording is too long. Keep it under 30 seconds.", 413);
  if (typeof text === "string" && text.length > 1000) return fail("That's a bit long. Try a shorter version.", 413);

  try {
    const said = audio instanceof File ? await transcribe(audio) : String(text ?? "").trim();
    if (!said) return fail("I didn't catch that. Try again?", 422);

    const { entries, reply } = await understand(said, readHabits(form.get("habits")));

    // The log matters more than the voice, so a failed voice still returns the log.
    const voice = await speak(reply).catch((error) => {
      console.error("Speech failed", error);
      return null;
    });
    return Response.json({ said, entries, reply, audio: voice } satisfies TalkResult);
  } catch (error) {
    console.error("Talk failed", error);
    return fail("Something went wrong on our side. Try again in a moment.", 502);
  }
}
