import { toLanguage } from "@/lib/languages";
import { today, toDate, type TalkResult } from "@/lib/log";
import { charge } from "@/lib/people";
import { transcribe, understand } from "@/lib/sarvam";

const MAX_AUDIO = 4_000_000;
const fail = (error: string, status: number) => Response.json({ error }, { status });

function readList(value: FormDataEntryValue | null) {
  try {
    const list: unknown = JSON.parse(String(value ?? "[]"));
    return Array.isArray(list) ? list.filter((h) => typeof h === "string").slice(0, 50).map((h) => h.slice(0, 60)) : [];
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
    const stop = await charge(request, audio instanceof File ? 30 : 8);
    if (stop) return stop;
    const language = toLanguage(form.get("language"));
    const habits = readList(form.get("habits"));
    const words = [...new Set([...readList(form.get("words")), ...habits])].slice(0, 50);
    const said = audio instanceof File ? await transcribe(audio, words, language) : String(text ?? "").trim();
    if (!said) return fail("I didn't catch that. Try again?", 422);

    const day = toDate(form.get("today"), today()) ?? today();
    return Response.json({ said, ...(await understand(said, habits, day, language)) } satisfies TalkResult);
  } catch (error) {
    console.error("Talk failed", error);
    return fail("Something went wrong on our side. Try again in a moment.", 502);
  }
}
