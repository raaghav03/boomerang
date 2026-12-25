import { Check, Globe, Mic } from "lucide-react";
import { cn } from "cn";
import { addDays, colorOf, format, mark, startOfWeek, type Habit, type Log, type Mark } from "@/lib/habits";
import { picture, shapeOf } from "@/lib/clay";
import { LANGUAGES, READY, toLanguage } from "@/lib/languages";
import { today } from "@/lib/log";
import { setLanguage } from "@/lib/store";
import { language, later, t } from "@/lib/words";

/** A clay object that fits the habit, on a tile of its colour. */
export function HabitIcon({ habit, className = "" }: { habit: Habit; className?: string }) {
  const { solid, soft } = colorOf(habit);
  const image = picture(shapeOf(habit.english ?? habit.name), solid);
  return (
    <span aria-hidden className={cn("grid size-14 shrink-0 place-items-center rounded-[20px]", className)} style={{ background: soft }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn in the browser, so there is nothing to optimise */}
      {image ? <img src={image} alt="" draggable={false} className="size-[84%] drop-shadow-[0_5px_5px_#0000001f]" /> : <span className="size-1/2 rounded-full" style={{ background: solid }} />}
    </span>
  );
}

const SAY: Record<Mark, string> = { done: later("done"), tiny: later("tiny version"), missed: later("missed"), rest: later("nothing planned"), open: later("still to do") };

/** This week, Monday to Sunday. Half full is a tiny version, and it still counts. */
export function Week({ habit, logs }: { habit: Habit; logs: Log[] }) {
  const { solid, soft } = colorOf(habit);
  const now = today();
  return (
    <ol className="grid grid-cols-7 gap-1.5" aria-label={t("{name} this week", { name: habit.name })}>
      {Array.from({ length: 7 }, (_, i) => {
        const day = addDays(startOfWeek(now), i);
        const kind = mark(habit, logs, day);
        const on = kind === "done" || kind === "tiny";
        return (
          <li key={day} aria-label={`${format(day, { weekday: "long" })}: ${t(SAY[kind])}`} className="flex flex-col items-center gap-1.5">
            <span aria-hidden className={cn("text-[13px] leading-none", day === now ? "font-bold text-ink" : "text-soft")}>{format(day, { weekday: "narrow" })}</span>
            <span className="grid h-8 w-full place-items-center rounded-xl" style={{ background: kind === "done" ? solid : kind === "tiny" ? `linear-gradient(to top, ${solid} 50%, ${soft} 50%)` : kind === "rest" ? "#f1ede6" : soft, boxShadow: day === now && !on ? `inset 0 0 0 2.5px ${solid}` : undefined }}>
              {on && <Check aria-hidden className="size-4 text-white" strokeWidth={3.5} />}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function TalkButton({ label, onClick, className = "" }: { label: string; onClick: () => void; className?: string }) {
  return (
    <button onClick={onClick} className={cn("press flex h-16 w-full items-center justify-center gap-3 rounded-full bg-ink text-lg font-semibold text-white shadow-float", className)}>
      <Mic aria-hidden className="size-6" />
      {label}
    </button>
  );
}

/** Opens the phone's own picker. Each language is listed by its own name. */
export function LanguagePicker({ className = "" }: { className?: string }) {
  return (
    <label className={cn("relative flex h-11 items-center gap-2 rounded-full px-4 font-semibold focus-within:ring-4 focus-within:ring-[#3b6cf6]/60", className)}>
      <Globe aria-hidden className="size-4.5" />
      {LANGUAGES[language()].own}
      <select aria-label={t("Language")} value={language()} onChange={(event) => setLanguage(toLanguage(event.target.value))} className="absolute inset-0 size-full cursor-pointer text-base opacity-0">
        {READY.map((code) => <option key={code} value={code} lang={code}>{LANGUAGES[code].own}</option>)}
      </select>
    </label>
  );
}

/** Bars that move with your voice. */
export function Bars({ level }: { level: number }) {
  return (
    <div aria-hidden className="flex h-16 items-center justify-center gap-1.5">
      {[0.35, 0.6, 0.85, 1, 0.85, 0.6, 0.35].map((size, i) => (
        <span key={i} className="w-2 rounded-full bg-current transition-[height] duration-100" style={{ height: `${10 + level * size * 54}px` }} />
      ))}
    </div>
  );
}
