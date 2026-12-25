"use client";

import { useState } from "react";
import { addDays, format, type Habit, type Log } from "@/lib/habits";
import { editHabit, editLog } from "@/lib/store";
import { t } from "@/lib/words";

const Label = ({ text, children }: { text: string; children: React.ReactNode }) => <label className="block space-y-1.5"><span className="font-semibold">{text}</span>{children}</label>;
const Actions = ({ onCancel }: { onCancel: () => void }) => (
  <div className="flex gap-3">
    <button type="button" className="press h-13 rounded-full bg-paper px-6 text-lg font-semibold" onClick={onCancel}>{t("Cancel")}</button>
    <button type="submit" className="press h-13 flex-1 rounded-full bg-ink text-lg font-semibold text-white">{t("Save")}</button>
  </div>
);
const form = "space-y-4 rounded-[28px] border-2 border-line bg-white p-5";

export function EditLog({ log, onDone }: { log: Log; onDone: () => void }) {
  return (
    <form className={form} onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const field = (name: string) => String(data.get(name)).trim() || null;
      editLog(log.id, { detail: field("detail"), minutes: Number(data.get("minutes")) || null, remember: field("remember"), due: field("remember") ? field("due") : null });
      onDone();
    }}>
      <Label text={t("What you did")}><input name="detail" maxLength={120} defaultValue={log.detail ?? ""} className="field" /></Label>
      <Label text={t("Minutes")}><input name="minutes" type="number" min={1} max={1440} defaultValue={log.minutes ?? ""} className="field" /></Label>
      <Label text={t("Bring back")}><input name="remember" maxLength={100} defaultValue={log.remember ?? ""} className="field" /></Label>
      <Label text={t("On this day")}><input name="due" type="date" defaultValue={log.due ?? ""} className="field" /></Label>
      <Actions onCancel={onDone} />
    </form>
  );
}

const MONDAY = "2024-01-01";

export function EditHabit({ habit, onDone }: { habit: Habit; onDone: () => void }) {
  const [days, setDays] = useState(habit.days);
  const [perWeek, setPerWeek] = useState(habit.perWeek);
  return (
    <form className={form} onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      editHabit(habit.id, { name: String(data.get("name")).trim() || habit.name, tiny: String(data.get("tiny")).trim() || habit.tiny, minutes: Number(data.get("minutes")) || null, days: [...days].sort(), perWeek });
      onDone();
    }}>
      <Label text={t("Habit")}><input name="name" required maxLength={40} defaultValue={habit.name} className="field" /></Label>
      <fieldset>
        <legend className="mb-1.5 font-semibold">{t("Which days")}</legend>
        <div className="grid grid-cols-7 gap-1.5">
          {[1, 2, 3, 4, 5, 6, 0].map((day, i) => {
            const date = addDays(MONDAY, i);
            const on = days.includes(day);
            return <button key={day} type="button" aria-label={format(date, { weekday: "long" })} aria-pressed={on} className={`press h-12 rounded-2xl text-lg font-semibold ${on ? "bg-ink text-white" : "bg-paper"}`} onClick={() => { setPerWeek(null); setDays(on ? days.filter((d) => d !== day) : [...days, day]); }}>{format(date, { weekday: "narrow" })}</button>;
          })}
        </div>
      </fieldset>
      <Label text={t("Or times a week, on any day")}>
        <select value={perWeek ?? ""} onChange={(event) => { const count = Number(event.target.value) || null; setPerWeek(count); if (count) setDays([]); }} className="field">
          <option value="">{t("Not set")}</option>
          {[1, 2, 3, 4, 5, 6].map((count) => <option key={count} value={count}>{count}</option>)}
        </select>
      </Label>
      <Label text={t("Minutes, if you want a target")}><input name="minutes" type="number" min={1} max={1440} defaultValue={habit.minutes ?? ""} className="field" /></Label>
      <Label text={t("On hard days")}><input name="tiny" maxLength={60} defaultValue={habit.tiny} className="field" /></Label>
      <Actions onCancel={onDone} />
    </form>
  );
}
