"use client";

import { useEffect, useRef, useState } from "react";
import { Keyboard, Mic, Send, Square, X } from "lucide-react";
import { memory, nudgeLine, type Habit, type Log } from "@/lib/habits";
import type { NudgeAction, NudgeResult } from "@/lib/log";
import { comeBack } from "@/lib/store";
import { language, t } from "@/lib/words";
import { hush, post, say, useRecorder } from "@/lib/use-voice";
import { Boomerang, MILESTONES } from "./boomerang";
import { Bars } from "./bits";
import { Scene } from "./scene";

type Line = { from: "you" | "boomerang"; text: string };

/** What arrives on your phone when you open an app you drift to. */
export function Notification({ habit, app, note, onOpen, onDismiss }: { habit: Habit; app: string; note: string | null; onOpen: () => void; onDismiss: () => void }) {
  return (
    <div className="absolute inset-0 z-40">
      <button aria-label={t("Dismiss")} className="fade absolute inset-0 bg-ink/30 backdrop-blur-sm" onClick={onDismiss} />
      <button autoFocus onClick={onOpen} className="drop press absolute inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] flex items-center gap-3 rounded-[28px] bg-white/95 p-4 text-left shadow-float">
        <span aria-hidden className="grid size-13 shrink-0 place-items-center rounded-2xl bg-[#ff5a1f]"><svg viewBox="0 0 240 190" className="w-9"><path d="M38 152 Q70 40 120 40 Q170 40 202 152" fill="none" stroke="#fff" strokeWidth="50" strokeLinecap="round" /></svg></span>
        <span className="min-w-0"><span className="flex justify-between gap-2 text-soft"><span>Boomerang</span><span>{t("now")}</span></span><span className="block text-lg leading-snug font-semibold">{nudgeLine(habit, note, app, t)}</span></span>
      </button>
    </div>
  );
}

export function Nudge({ habit, logs, app, comebacks, onClose }: { habit: Habit; logs: Log[]; app: string; comebacks: number; onClose: () => void }) {
  const [chat, setChat] = useState<Line[]>([]);
  const [action, setAction] = useState<NudgeAction>("go");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [won, setWon] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  const recorder = useRecorder((audio) => talk({ audio }));
  const note = memory(habit, logs);

  const context = (lines: Line[]) => JSON.stringify({ language: language(), habit: habit.name, tiny: habit.tiny, note, app, chat: lines.slice(-8).map((line) => `${line.from === "you" ? "Them" : "You"}: ${line.text}`) });

  useEffect(() => {
    alive.current = true;
    const timer = setTimeout(async () => {
      // If Sarvam can't be reached, a plain opening still gets the job done.
      const opening = await post<NudgeResult>("/api/nudge", { context: context([]) }).then((result) => result.reply, () => (note ? t("{name} time. You wanted to come back to this: {note}. Ready?", { name: habit.name, note: note.toLowerCase() }) : t("{name} is waiting for you. Ready?", { name: habit.name })));
      if (!alive.current) return;
      setChat([{ from: "boomerang", text: opening }]);
      setBusy(false);
    }, 60);
    return () => {
      alive.current = false;
      clearTimeout(timer);
      hush();
    };
    // Writes the opening line once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chat, busy, error]);

  async function talk(input: { audio: File } | { text: string }) {
    setBusy(true);
    setError("");
    try {
      const result = await post<NudgeResult>("/api/nudge", { ...input, context: context(chat) });
      if (!alive.current) return;
      setChat((lines) => [...lines, { from: "you", text: result.said ?? "" }, { from: "boomerang", text: result.reply }]);
      setAction(result.action);
      setText("");
      setTyping(false);
      // You spoke, so it speaks back. Typed replies stay quiet.
      if ("audio" in input) say(result.reply).catch(() => {});
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("Something went wrong. Try again?"));
    } finally {
      setBusy(false);
    }
  }
  async function listen() {
    setError("");
    hush();
    if (!(await recorder.start())) {
      setTyping(true);
      setError(t("I can't use the microphone, so type it instead."));
    }
  }
  function back() {
    recorder.cancel();
    hush();
    comeBack();
    setWon(true);
  }

  if (won) return <Comeback total={comebacks} app={app} habit={habit} smaller={action === "smaller"} onClose={onClose} />;

  const over = action === "break" || action === "later" || action === "skip";
  return (
    <div className="fade absolute bg-[#241039] text-white inset-0 z-40 flex flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]" role="dialog" aria-modal="true" aria-label={t("Nudge for {name}", { name: habit.name })}>
      <Scene time="dusk" className="h-[62%]" />
      <button aria-label={t("Close")} className="press relative grid size-12 place-items-center self-end rounded-full bg-white/15" onClick={onClose}><X className="size-5" /></button>
      <Boomerang mood={recorder.listening ? "listening" : over ? "happy" : "away"} total={comebacks} className={`-mx-5 -mt-6 shrink-0 transition-[height] duration-500 ${chat.length > 1 ? "h-44" : "h-[38%]"}`} />
      <div className="relative min-h-0 flex-1 overflow-y-auto" aria-live="polite">
        <div className="flex min-h-full flex-col justify-end gap-3 pb-5">
          {chat.map((line, i) => line.from === "you"
            ? <p key={i} className="fade max-w-[85%] self-end rounded-[26px] rounded-br-lg bg-white px-5 py-3 text-lg text-ink">{line.text}</p>
            : <p key={i} className={`fade max-w-[94%] font-bold text-balance ${i === chat.length - 1 ? "text-[2rem] leading-[1.12]" : "text-lg text-white/75"}`}>{line.text}</p>)}
          {busy && <div role="status" aria-label={t("Thinking")} className="think flex gap-2 py-3">{[0, 1, 2].map((i) => <span key={i} className="size-3 rounded-full bg-white" />)}</div>}
          {error && <p role="alert" className="rounded-2xl bg-white/15 px-4 py-3">{error}</p>}
          <div ref={end} />
        </div>
      </div>
      {over ? <button className="press h-16 rounded-full bg-white text-lg font-semibold text-ink" onClick={onClose}>{action === "break" ? t("Enjoy my break") : t("Okay")}</button>
        : recorder.listening ? <><Bars level={recorder.level} /><button className="press mt-3 flex h-16 items-center justify-center gap-3 rounded-full bg-white text-lg font-semibold text-ink" onClick={recorder.stop}><Square aria-hidden className="size-5 fill-current" />{t("Done talking")}</button></>
        : typing ? <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); if (text.trim()) talk({ text }); }}>
            <button type="button" aria-label={t("Talk instead")} className="press grid size-15 shrink-0 place-items-center rounded-full bg-white/15" onClick={() => { setTyping(false); listen(); }}><Mic className="size-6" /></button>
            <input autoFocus aria-label={t("Your reply")} maxLength={280} value={text} onChange={(event) => setText(event.target.value)} placeholder={t("I'm tired")} className="h-15 min-w-0 flex-1 rounded-full bg-white px-5 text-lg text-ink outline-none placeholder:text-soft focus-visible:ring-4 focus-visible:ring-white/50" />
            <button type="submit" aria-label={t("Send")} disabled={busy || !text.trim()} className="press grid size-15 shrink-0 place-items-center rounded-full bg-white text-ink"><Send className="size-5" /></button>
          </form>
        : <div className="space-y-3">
            <button disabled={busy} className="press h-16 w-full rounded-full bg-white text-xl font-bold text-ink" onClick={back}>{action === "smaller" ? t("Okay, the small one") : t("Let's go")}</button>
            <div className="flex gap-3">
              <button disabled={busy} className="press flex h-15 flex-1 items-center justify-center gap-2.5 rounded-full bg-white/15 text-lg font-semibold" onClick={listen}><Mic aria-hidden className="size-5" />{t("Talk back")}</button>
              <button disabled={busy} aria-label={t("Type back")} className="press grid size-15 shrink-0 place-items-center rounded-full bg-white/15" onClick={() => setTyping(true)}><Keyboard className="size-5" /></button>
              <button className="press h-15 rounded-full bg-white/15 px-5 text-lg font-semibold" onClick={onClose}>{t("On a break")}</button>
            </div>
          </div>}
    </div>
  );
}

function Comeback({ total, app, habit, smaller, onClose }: { total: number; app: string; habit: Habit; smaller: boolean; onClose: () => void }) {
  const next = MILESTONES.find((milestone) => milestone > total);
  return (
    <div className="absolute bg-[#241039] text-white inset-0 z-40 flex flex-col items-center overflow-hidden px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center" role="dialog" aria-modal="true" aria-label={t("You came back")}>
      <Scene time="dusk" className="h-[62%]" />
      <svg aria-hidden viewBox="0 0 430 480" className="absolute inset-x-0 top-0 w-full"><path className="flight" pathLength="1" d="M455 20C330 -30 50 10 34 130C28 180 60 215 120 222" fill="none" stroke="#ffd9a0" strokeOpacity=".45" strokeWidth="3" strokeLinecap="round" /></svg>
      <Boomerang mood="home" total={total} className="mt-[12dvh] h-72 w-full shrink-0" />
      <p className="pop relative text-[8.5rem] leading-[0.85] font-extrabold tracking-tighter tabular-nums">{total}</p>
      <div className="late relative mt-3 flex-1 space-y-3">
        <h1 className="text-2xl font-bold">{total === 1 ? t("comeback") : t("comebacks")}</h1>
        <p className="mx-auto max-w-xs text-xl text-white/85 text-balance">{MILESTONES.includes(total) ? t("You earned a new stripe. It's yours to keep.") : t("{app} had you, and you still came back.", { app })}</p>
        {next && !MILESTONES.includes(total) && <p className="text-lg text-white/75">{t("{count} more to your next stripe", { count: next - total })}</p>}
      </div>
      <button autoFocus className="press relative h-16 w-full shrink-0 rounded-full bg-white text-xl font-bold text-ink" onClick={onClose}>{smaller ? t("Do the small one") : t("Start {name}", { name: habit.name.toLowerCase() })}</button>
    </div>
  );
}
