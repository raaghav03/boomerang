"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Pencil, Settings2, Trash2 } from "lucide-react";
import { addDays, best, colorOf, format, isOpen, mark, memory, nextUp, schedule, startOfWeek, streak, week, type Habit, type Log } from "@/lib/habits";
import { today } from "@/lib/log";
import { clearAll, loadExample, removeHabit, removeLog, startFresh, toggleApp, type State } from "@/lib/store";
import { later, t } from "@/lib/words";
import { Boomerang } from "./boomerang";
import { HabitIcon, LanguagePicker, TalkButton, Week } from "./bits";
import { Scene } from "./scene";
import { NudgeSetup } from "./setup";
import { EditHabit, EditLog } from "./edit";

const scroll = "absolute inset-0 overflow-y-auto overscroll-contain";
const page = `${scroll} px-5 pt-[max(1.5rem,env(safe-area-inset-top))]`;
const sheet = "relative -mt-9 rounded-t-[36px] bg-paper px-5 pt-5";
const round = "press grid size-12 shrink-0 place-items-center rounded-full bg-white/85 backdrop-blur";
const dock = "pointer-events-none sticky bottom-0 -mx-5 mt-2 bg-gradient-to-t from-paper from-65% to-transparent px-5 pt-9 pb-[max(1.5rem,env(safe-area-inset-bottom))] [&>*]:pointer-events-auto";

export function Start({ onTalk }: { onTalk: () => void }) {
  return (
    <div className={`${scroll} flex flex-col`}>
      <Scene time="day" />
      <div className="relative flex justify-end px-4 pt-[max(0.75rem,env(safe-area-inset-top))]"><LanguagePicker className="bg-white/70" /></div>
      <div className="rise relative space-y-3 px-7 pt-[2dvh] text-center">
        <h1 className="text-[2.6rem] leading-[1.02] font-extrabold tracking-tight text-balance">{t("What do you want to keep coming back to?")}</h1>
        <p className="text-xl text-balance text-ink/80">{t("Say any habit. When you drift, I'll bring you back.")}</p>
      </div>
      <div className="relative flex min-h-48 flex-1 flex-col justify-end"><Boomerang mood="home" ground className="h-[min(19rem,40dvh)] w-full" /></div>
      <div className="relative space-y-1 px-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <TalkButton label={t("Say a habit")} onClick={onTalk} />
        <button className="press h-12 w-full rounded-full text-lg font-semibold" onClick={loadExample}>{t("See an example first")}</button>
      </div>
    </div>
  );
}

export function Today({ store, go, onTalk, onDrift }: { store: State; go: (to: string) => void; onTalk: () => void; onDrift: () => void }) {
  const { habits, logs, comebacks } = store;
  const next = nextUp(habits, logs);
  const note = next && memory(next, logs);
  return (
    <div className={scroll}>
      <div className="relative flex h-[27.5rem] flex-col overflow-hidden px-6 pt-[max(1.25rem,env(safe-area-inset-top))]">
        <Scene time="day" />
        <header className="relative flex items-center justify-between">
          <p className="text-lg font-semibold">{format(today(), { weekday: "long", day: "numeric", month: "long" })}</p>
          <button aria-label={t("Settings")} className={round} onClick={() => go("settings")}><Settings2 className="size-5" /></button>
        </header>
        <div className="rise relative mt-1.5">
          <p className="text-lg text-ink/80">{next ? note ? t("Next, {name}", { name: `${next.name[0].toLowerCase()}${next.name.slice(1)}` }) : next.minutes ? t("Next, {count} minutes", { count: next.minutes }) : t("Next") : t("That's everything")}</p>
          <h1 className="mt-0.5 text-[2.35rem] leading-[1.03] font-extrabold tracking-tight text-balance">{note ?? (next ? t("{name}, whenever you're ready", { name: next.name }) : t("The rest of the day is yours"))}</h1>
        </div>
        <div className="absolute inset-x-0 bottom-9 flex items-center justify-center pr-3">
          <Boomerang mood="happy" ground total={comebacks} className="h-48 w-60 shrink-0" />
          {comebacks > 0 && <p className="fade -ml-1 text-center"><span className="block text-[4.25rem] leading-[0.85] font-extrabold tracking-tight tabular-nums">{comebacks}</span><span className="text-lg font-semibold">{comebacks === 1 ? t("comeback") : t("comebacks")}</span></p>}
        </div>
      </div>

      <div className={sheet}>
        {store.example && <p className="mb-3 flex items-center justify-between pl-2 text-soft">{t("Example data")} <button className="press h-11 rounded-full px-3 font-semibold text-ink underline underline-offset-4" onClick={startFresh}>{t("Start my own")}</button></p>}
        <ul className="rise space-y-3">
          {habits.map((habit) => {
            const count = streak(habit, logs);
            const progress = week(habit, logs);
            return (
              <li key={habit.id}>
                <button className="press w-full rounded-[30px] bg-white p-4 text-left shadow-card" onClick={() => go(`habit/${habit.id}`)}>
                  <span className="flex items-center gap-3.5">
                    <HabitIcon habit={habit} />
                    <span className="min-w-0 flex-1"><span className="block truncate text-xl leading-tight font-bold">{habit.name}</span><span className="text-soft">{progress ? t("{done} of {target} this week", progress) : schedule(habit)}</span></span>
                    <span className="shrink-0 pr-1 text-right">{count > 1
                      ? <><span className="block text-[2rem] leading-none font-extrabold tabular-nums" style={{ color: colorOf(habit).text }}>{count}</span><span className="text-sm text-soft">{habit.perWeek ? t("in a row") : t("days")}</span></>
                      : <span className="font-semibold" style={{ color: colorOf(habit).text }}>{count === 1 ? t("Day one") : isOpen(habit, logs) ? t("Start today") : ""}</span>}</span>
                  </span>
                  <span className="mt-4 block"><Week habit={habit} logs={logs} /></span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className={dock}>
          <div className="flex gap-2.5">
            <TalkButton label={t("Tell me")} onClick={onTalk} />
            <button className="press h-16 w-full rounded-full bg-[#ff6a26] text-lg font-semibold text-ink shadow-float" onClick={onDrift}>{t("I'm drifting")}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Month({ habit, logs }: { habit: Habit; logs: Log[] }) {
  const now = today();
  const [month, setMonth] = useState(now.slice(0, 7));
  const { solid, soft, text } = colorOf(habit);
  const first = `${month}-01`;
  const shift = (by: number) => setMonth(addDays(by < 0 ? addDays(first, -1) : addDays(first, 32), 0).slice(0, 7));
  const from = startOfWeek(first);
  const days = Array.from({ length: 42 }, (_, i) => addDays(from, i));
  const filled = (day: string) => ["done", "tiny"].includes(mark(habit, logs, day)) && day.startsWith(month);
  const rows = days[35].startsWith(month) ? 42 : days[28].startsWith(month) ? 35 : 28;
  return (
    <section className="rounded-[32px] bg-white p-5 shadow-card">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xl font-bold">{format(first, { month: "long" })} <span className="text-[#8c8078]">{month.slice(0, 4)}</span></h2>
        <div className="flex gap-1">
          <button aria-label={t("Earlier month")} className="press grid size-11 place-items-center rounded-full bg-paper" onClick={() => shift(-1)}><ChevronLeft className="size-5" /></button>
          <button aria-label={t("Later month")} disabled={month >= now.slice(0, 7)} className="press grid size-11 place-items-center rounded-full bg-paper" onClick={() => shift(1)}><ChevronRight className="size-5" /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-y-1.5 text-center">
        {days.slice(0, 7).map((day) => <span key={`name-${day}`} aria-hidden className="pb-1 text-sm text-soft">{format(day, { weekday: "narrow" })}</span>)}
        {days.slice(0, rows).map((day, i) => {
          if (!day.startsWith(month)) return <span key={day} />;
          const kind = mark(habit, logs, day);
          const on = filled(day);
          // Days next to each other join into one bar.
          const left = on && i % 7 > 0 && filled(days[i - 1]);
          const right = on && i % 7 < 6 && filled(days[i + 1]);
          return (
            <span key={day} aria-label={`${format(day, { day: "numeric", month: "long" })}${on ? `, ${kind === "tiny" ? t("tiny version") : t("done")}` : ""}`} className="grid h-11 place-items-center text-lg font-semibold"
              style={{ background: on ? soft : undefined, color: on ? text : day > now ? "#a89d94" : undefined, borderRadius: `${left ? 0 : 22}px ${right ? 0 : 22}px ${right ? 0 : 22}px ${left ? 0 : 22}px` }}>
              <span className="relative grid size-11 place-items-center rounded-full" style={day === now ? { boxShadow: `inset 0 0 0 2.5px ${solid}` } : undefined}>
                {Number(day.slice(8))}
                {kind === "tiny" && <span aria-hidden className="absolute bottom-1 size-1.5 rounded-full" style={{ background: solid }} />}
              </span>
            </span>
          );
        })}
      </div>
      <p className="mt-3 text-soft">{t("A dot means the tiny version. It still counts.")}</p>
    </section>
  );
}

export function HabitScreen({ habit, store, go, onTalk }: { habit: Habit; store: State; go: (to: string) => void; onTalk: () => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const logs = store.logs.filter((log) => log.habitId === habit.id).sort((a, b) => b.day.localeCompare(a.day));
  const { solid, soft, text } = colorOf(habit);
  const count = streak(habit, store.logs);
  const progress = week(habit, store.logs);
  const waiting = logs.find((log) => log.remember);
  return (
    <div className={scroll}>
      <div className="relative px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-16" style={{ background: `linear-gradient(${soft}, ${solid}66)` }}>
        <header className="flex justify-between">
          <button aria-label={t("Back to today")} className={round} onClick={() => go("")}><ChevronLeft className="size-6" /></button>
          <button aria-label={t("Edit habit")} className={round} onClick={() => setEditing(editing === "habit" ? null : "habit")}><Pencil className="size-5" /></button>
        </header>
        <div className="rise mt-1 flex items-center justify-between">
          <HabitIcon habit={habit} className="bob -ml-3 size-44 bg-transparent!" />
          <p className="text-right"><span className="block text-[7rem] leading-[0.8] font-extrabold tracking-tighter tabular-nums">{count}</span><span className="mt-2 block text-xl font-semibold">{count === 1 ? t("day so far") : t("in a row")}</span></p>
        </div>
        <h1 className="text-[2.4rem] leading-none font-extrabold tracking-tight break-words">{habit.name}</h1>
        <p className="mt-1.5 text-lg text-ink/80">{schedule(habit)}{habit.minutes ? `, ${t("{count} min", { count: habit.minutes })}` : ""}</p>
      </div>
      <div className={sheet}>
      <div className="rise space-y-4">
        {editing === "habit" && <>
          <EditHabit habit={habit} onDone={() => setEditing(null)} />
          {removing ? <div className="flex items-center gap-2 rounded-[28px] bg-white p-4 shadow-card"><p className="flex-1 text-lg">{t("Delete {name} and its logs?", { name: habit.name })}</p><button className="press h-12 rounded-full bg-paper px-5 font-semibold" onClick={() => setRemoving(false)}>{t("Keep")}</button><button className="press h-12 rounded-full bg-[#b3261e] px-5 font-semibold text-white" onClick={() => { removeHabit(habit.id); go(""); }}>{t("Delete")}</button></div>
            : <button className="press h-12 w-full rounded-full text-lg font-semibold text-[#b3261e]" onClick={() => setRemoving(true)}>{t("Delete this habit")}</button>}
        </>}
        {waiting && <section className="rounded-[32px] p-6" style={{ background: soft }}>
          <h2 className="font-semibold" style={{ color: text }}>{waiting.due && waiting.due > today() ? t("Coming back {day}", { day: format(waiting.due, { weekday: "long" }) }) : t("Coming back next time")}</h2>
          <p className="mt-1.5 text-[1.75rem] leading-tight font-bold text-balance">{waiting.remember}</p>
        </section>}
        <section className="grid grid-cols-3 gap-3 text-center">
          {[[best(habit, store.logs), t("best run")], [new Set(logs.map((log) => log.day)).size, t("times done")], [progress ? `${progress.done}/${progress.target}` : t("Any"), t("this week")]].map(([value, label]) => (
            <p key={label} className="rounded-[26px] bg-white py-4 shadow-card"><span className="block text-3xl font-extrabold tabular-nums">{value}</span><span className="text-soft">{label}</span></p>
          ))}
        </section>
        <Month habit={habit} logs={store.logs} />
        <section>
          <h2 className="px-1 pt-2 pb-2 text-xl font-bold">{t("What you told me")}</h2>
          {logs.length ? <ul className="divide-y divide-line rounded-[32px] bg-white px-5 shadow-card">
            {logs.slice(0, 12).map((log) => <li key={log.id} className="py-3">
              {editing === log.id ? <EditLog log={log} onDone={() => setEditing(null)} /> : <div className="flex items-center gap-1">
                <div className="min-w-0 flex-1"><p className="text-lg font-semibold">{log.detail ?? habit.name}</p><p className="text-soft">{log.day === today() ? t("Today") : format(log.day, { weekday: "short", day: "numeric", month: "short" })}{log.minutes ? `, ${t("{count} min", { count: log.minutes })}` : ""}</p></div>
                <button aria-label={t("Edit {name}", { name: log.detail ?? habit.name })} className="press grid size-11 place-items-center rounded-full" onClick={() => setEditing(log.id)}><Pencil className="size-5" /></button>
                <button aria-label={t("Delete {name}", { name: log.detail ?? habit.name })} className="press grid size-11 place-items-center rounded-full" onClick={() => removeLog(log.id)}><Trash2 className="size-5" /></button>
              </div>}
            </li>)}
          </ul> : <p className="px-1 text-lg text-soft">{t("Nothing yet. Tell me when you've done it, in your own words.")}</p>}
        </section>
      </div>
      <div className={dock}><TalkButton label={t("Tell me what you did")} onClick={onTalk} /></div>
      </div>
    </div>
  );
}

const APPS = ["Instagram", "YouTube", "X", "TikTok", "Reddit", "Snapchat", later("Games")];

export function Settings({ store, go, onDrift }: { store: State; go: (to: string) => void; onDrift: () => void }) {
  const [sure, setSure] = useState(false);
  const [failed, setFailed] = useState("");
  const card = "rounded-[32px] bg-white p-6 shadow-card";
  return (
    <div className={`${page} pb-8`}>
      <button aria-label={t("Back to today")} className={round} onClick={() => go("")}><ChevronLeft className="size-6" /></button>
      <div className="rise space-y-4 pt-5">
        <h1 className="px-1 text-[2.4rem] leading-none font-extrabold tracking-tight">{t("Settings")}</h1>
        <section className={`${card} flex items-center justify-between gap-4`}>
          <h2 className="text-xl font-bold">{t("Language")}</h2>
          <LanguagePicker className="bg-paper" />
        </section>
        <section className={card}>
          <h2 className="text-xl font-bold">{t("Where do you drift to?")}</h2>
          <p className="mt-1 text-soft">{t("Only these count. Everything else is yours.")}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {APPS.map((app) => <button key={app} aria-pressed={store.apps.includes(app)} className={`press h-12 rounded-full px-5 text-lg font-semibold ${store.apps.includes(app) ? "bg-ink text-white" : "bg-paper"}`} onClick={() => toggleApp(app)}>{t(app)}</button>)}
          </div>
        </section>
        <NudgeSetup store={store} />
        <button disabled={!store.habits.length} className="press h-14 w-full rounded-full bg-white text-lg font-semibold shadow-card" onClick={onDrift}>{t("See what a nudge looks like")}</button>
        <section className={card}>
          <h2 className="text-xl font-bold">{t("Your data")}</h2>
          <p className="mt-1 text-soft">{t("Your habits and logs are kept on this device, with a copy on our server so nudges know what's next. What you say is sent to Sarvam to be understood.")}</p>
          {sure ? <div className="mt-4 flex gap-2"><button className="press h-13 flex-1 rounded-full bg-paper text-lg font-semibold" onClick={() => setSure(false)}>{t("Keep it")}</button><button className="press h-13 flex-1 rounded-full bg-[#b3261e] text-lg font-semibold text-white" onClick={() => clearAll().then(() => go(""), (cause: Error) => setFailed(cause.message))}>{t("Delete all")}</button></div>
            : <button className="press mt-4 h-13 w-full rounded-full bg-paper text-lg font-semibold text-[#b3261e]" onClick={() => setSure(true)}>{t("Delete everything")}</button>}
          {failed && <p role="alert" className="mt-3 text-[#b3261e]">{failed}</p>}
        </section>
      </div>
    </div>
  );
}
