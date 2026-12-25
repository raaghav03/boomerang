"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Keyboard, Mic, RotateCcw, Volume2, X } from "lucide-react";
import { colorOf, format, schedule, streak, type Habit, type Log } from "@/lib/habits";
import { today, type TalkResult } from "@/lib/log";
import { saveTalk, useStore } from "@/lib/store";
import { language, t } from "@/lib/words";
import { hush, post, say, useRecorder } from "@/lib/use-voice";
import { EditHabit, EditLog } from "./edit";
import { Bars, HabitIcon } from "./bits";
import { Boomerang } from "./boomerang";

type Saved = { reply: string; said: string; logs: Log[]; habits: Habit[]; undo: () => void };

/** Slides up over any screen. One place to log something, start a habit, or do both at once. */
export function Talk({ first = false, onClose }: { first?: boolean; onClose: () => void }) {
  const store = useStore();
  const [mode, setMode] = useState<"voice" | "type">("voice");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [saved, setSaved] = useState<Saved | null>(null);
  const [fixing, setFixing] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const open = useRef(true);

  const recorder = useRecorder((audio) => send({ audio }));
  const { start, cancel } = recorder;

  async function listen() {
    setError("");
    setMode("voice");
    if (!(await start())) {
      setMode("type");
      setError(t("I can't use the microphone, so type it instead. You can allow it in your browser settings."));
    }
  }
  useEffect(() => {
    open.current = true;
    panel.current?.focus();
    // A short wait stops React's double start in development from asking for the microphone twice.
    const timer = setTimeout(listen, 60);
    return () => {
      open.current = false;
      clearTimeout(timer);
      hush();
    };
    // Starts listening once, when the sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function send(input: { audio: File } | { text: string }) {
    if (!store) return;
    setBusy(true);
    setError("");
    try {
      const result = await post<TalkResult>("/api/talk", {
        ...input,
        today: today(),
        language: language(),
        words: JSON.stringify(store.words),
        habits: JSON.stringify(store.habits.map((habit) => habit.name)),
      });
      if (!open.current) return;
      if (!result.entries.length && !result.habits.length) setError(`${result.reply} ${t("Tell me a habit to start, or something you did.")}`);
      else setSaved({ reply: result.reply, said: result.said, ...saveTalk(result.entries, result.habits) });
      setText("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("Something went wrong. Try again?"));
    } finally {
      setBusy(false);
    }
  }

  const close = () => {
    cancel();
    onClose();
  };

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-end" onKeyDown={(event) => event.key === "Escape" && close()}>
      <button aria-label={t("Close")} tabIndex={-1} className="fade absolute inset-0 bg-ink/45 backdrop-blur-[3px]" onClick={close} />
      <div ref={panel} role="dialog" aria-modal="true" aria-label={t("Talk to Boomerang")} tabIndex={-1} className="sheet relative max-h-[92%] overflow-y-auto rounded-t-[36px] bg-white px-6 pt-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] outline-none">
        {saved && store ? (
          <div className="rise space-y-5">
            <div className="flex items-start gap-3">
              <h2 className="flex-1 text-[1.75rem] leading-tight font-bold text-balance">{saved.reply}</h2>
              <Speak text={saved.reply} />
            </div>
            {saved.habits.map(({ id }) => {
              const habit = store.habits.find((item) => item.id === id);
              if (!habit) return null;
              return fixing === id ? <EditHabit key={id} habit={habit} onDone={() => setFixing(null)} /> : (
                <div key={id} className="rounded-[28px] p-5" style={{ background: colorOf(habit).soft }}>
                  <div className="flex items-center gap-3"><HabitIcon habit={habit} /><p className="text-2xl font-bold">{habit.name}</p></div>
                  <dl className="mt-4 space-y-2 text-lg">
                    <div className="flex justify-between gap-4"><dt>{t("How often")}</dt><dd className="text-right font-semibold">{schedule(habit)}</dd></div>
                    {habit.minutes && <div className="flex justify-between gap-4"><dt>{t("How long")}</dt><dd className="font-semibold">{t("{count} min", { count: habit.minutes })}</dd></div>}
                    <div className="flex justify-between gap-4"><dt>{t("On hard days")}</dt><dd className="text-right font-semibold">{habit.tiny}</dd></div>
                  </dl>
                  <Change onClick={() => setFixing(id)} />
                </div>
              );
            })}
            {saved.logs.map(({ id }) => {
              const log = store.logs.find((item) => item.id === id);
              const habit = store.habits.find((item) => item.id === log?.habitId);
              if (!log || !habit) return null;
              const count = streak(habit, store.logs);
              return fixing === id ? <EditLog key={id} log={log} onDone={() => setFixing(null)} /> : (
                <div key={id} className="rounded-[28px] p-5" style={{ background: colorOf(habit).soft }}>
                  <div className="flex items-center gap-3">
                    <HabitIcon habit={habit} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xl font-bold">{habit.name}{log.minutes ? `, ${t("{count} min", { count: log.minutes })}` : ""}</p>
                      {log.detail && <p className="text-ink/75">{log.detail}</p>}
                    </div>
                    {count > 1 && <p className="text-right leading-none"><span className="text-3xl font-extrabold">{count}</span><br /><span className="text-sm">{t("in a row")}</span></p>}
                  </div>
                  {log.remember && <p className="mt-4 rounded-2xl bg-white/70 px-4 py-3"><span className="text-ink/70">{log.due ? t("I'll bring this back on {day}:", { day: format(log.due, { weekday: "long" }) }) : t("I'll bring this back next time:")}</span><br /><span className="text-lg font-semibold">{log.remember}</span></p>}
                  <Change onClick={() => setFixing(id)} />
                </div>
              );
            })}
            <div className="flex gap-3">
              <button className="press h-15 rounded-full bg-paper px-6 text-lg font-semibold" onClick={() => { saved.undo(); setSaved(null); listen(); }}><RotateCcw aria-hidden className="mr-2 inline size-5" />{t("Undo")}</button>
              <button className="press h-15 flex-1 rounded-full bg-ink text-lg font-semibold text-white" onClick={close}><Check aria-hidden className="mr-2 inline size-5" />{t("That's it")}</button>
            </div>
          </div>
        ) : (
          <div className="flex min-h-[24rem] flex-col">
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-[1.75rem] leading-tight font-bold text-balance">{busy ? t("Got it, one second") : first ? t("What do you want to keep coming back to?") : t("What did you do?")}</h2>
              <button aria-label={t("Close")} className="press grid size-12 shrink-0 place-items-center rounded-full bg-paper" onClick={close}><X className="size-5" /></button>
            </div>
            {!busy && <p className="mt-2 text-lg text-soft">{first ? t("“Read before bed” or “Gym four times a week”") : t("Or tell me a new habit to start.")}</p>}
            {error && <p role="alert" className="mt-4 rounded-2xl bg-[#ffe4d6] px-4 py-3 text-[#8a2c06]">{error}</p>}
            <div className="flex flex-1 flex-col justify-end pt-6" aria-live="polite">
              {busy ? <div className="think flex flex-1 items-center justify-center gap-2.5" role="status" aria-label={t("Thinking")}>{[0, 1, 2].map((i) => <span key={i} className="size-4 rounded-full bg-[#ff5a1f]" />)}</div>
                : mode === "type" ? (
                  <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); if (text.trim()) send({ text }); }}>
                    <textarea autoFocus aria-label={t("Type it")} rows={3} maxLength={1000} value={text} onChange={(event) => setText(event.target.value)} placeholder={first ? t("Read before bed") : t("Did 40 minutes, legs, squats were too heavy")} className="field h-auto resize-none py-3 placeholder:text-soft" />
                    <div className="flex gap-3">
                      <button type="button" aria-label={t("Talk instead")} className="press grid size-15 place-items-center rounded-full bg-paper" onClick={listen}><Mic className="size-6" /></button>
                      <button type="submit" disabled={!text.trim()} className="press h-15 flex-1 rounded-full bg-ink text-lg font-semibold text-white">{t("Save it")}</button>
                    </div>
                  </form>
                ) : <>
                  <div className="-mt-4 flex flex-1 flex-col items-center text-[#ff5a1f]"><Boomerang mood={recorder.listening ? "listening" : "happy"} total={store?.comebacks} className="h-40 w-56" /><div className="h-16">{recorder.listening && <Bars level={recorder.level} />}</div></div>
                  <div className="flex gap-3">
                    <button aria-label={t("Type instead")} className="press grid size-15 place-items-center rounded-full bg-paper" onClick={() => { cancel(); setMode("type"); }}><Keyboard className="size-6" /></button>
                    <button className="press h-15 flex-1 rounded-full bg-ink text-lg font-semibold text-white" onClick={recorder.listening ? recorder.stop : listen}>{recorder.listening ? t("Done talking") : t("Tap to talk")}</button>
                  </div>
                </>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const Change = ({ onClick }: { onClick: () => void }) => <button className="press mt-3 -ml-3 h-11 rounded-full px-3 font-semibold underline underline-offset-4" onClick={onClick}>{t("Change something")}</button>;

export function Speak({ text, className = "bg-paper" }: { text: string; className?: string }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <button aria-label={failed ? t("That didn't work. Try to hear it again") : t("Hear it")} disabled={busy} className={`press grid size-12 shrink-0 place-items-center rounded-full ${className}`}
      onClick={async () => { setBusy(true); setFailed(false); await say(text).catch(() => setFailed(true)); setBusy(false); }}>
      {failed ? <RotateCcw className="size-5" /> : <Volume2 className="size-5" />}
    </button>
  );
}
