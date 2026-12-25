import { toLanguage } from "@/lib/languages";
import { charge } from "@/lib/people";
import { speak } from "@/lib/sarvam";

/** Voice is the most expensive step, so it only runs when someone asks to hear a reply. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text || text.length > 200) return Response.json({ error: "Send up to 200 characters." }, { status: 400 });
  try {
    const stop = await charge(request, Math.ceil(text.length * 0.2));
    if (stop) return stop;
    const audio = await speak(text, toLanguage(body.language));
    if (!audio) throw new Error("Sarvam returned no audio");
    return Response.json({ audio });
  } catch (error) {
    console.error("Speech failed", error);
    return Response.json({ error: "I couldn't say that out loud. Try again?" }, { status: 502 });
  }
}
