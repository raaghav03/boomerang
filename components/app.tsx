"use client";

import { useEffect, useState } from "react";
import { memory, nextUp, type Habit } from "@/lib/habits";
import { useStore } from "@/lib/store";
import { Nudge, Notification } from "./nudge";
import { HabitScreen, Settings, Start, Today } from "./screens";
import { Talk } from "./talk";

/** The screen is kept in the address, so the back button and swiping back work. */
function useScreen() {
  const [screen, setScreen] = useState(() => location.hash.slice(1));
  useEffect(() => {
    const read = () => setScreen(location.hash.slice(1));
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);
  return [screen, (to: string) => { location.hash = to; }] as const;
}

export function App() {
  const store = useStore();
  const [screen, go] = useScreen();
  const [talking, setTalking] = useState(false);
  const [drift, setDrift] = useState<{ habit: Habit; app: string; open: boolean } | null>(null);
  if (!store) return null;

  const talk = () => setTalking(true);
  const start = () => {
    const habit = nextUp(store.habits, store.logs) ?? store.habits[0];
    if (habit) setDrift({ habit, app: store.apps[0] ?? "Your phone", open: false });
  };
  const habit = store.habits.find((item) => `habit/${item.id}` === decodeURIComponent(screen));
  const covered = talking || !!drift;

  return (
    <>
      <div key={habit?.id ?? `${screen}-${store.comebacks}`} inert={covered} className="fade absolute inset-0">
        {habit ? <HabitScreen habit={habit} store={store} go={go} onTalk={talk} />
          : screen === "settings" ? <Settings store={store} go={go} onDrift={start} />
          : store.habits.length ? <Today store={store} go={go} onTalk={talk} onDrift={start} />
          : <Start onTalk={talk} />}
      </div>
      {talking && <Talk first={!store.habits.length} onClose={() => setTalking(false)} />}
      {drift && (drift.open
        ? <Nudge habit={drift.habit} logs={store.logs} app={drift.app} comebacks={store.comebacks} onClose={() => { setDrift(null); go(""); }} />
        : <Notification habit={drift.habit} app={drift.app} note={memory(drift.habit, store.logs)} onOpen={() => setDrift({ ...drift, open: true })} onDismiss={() => setDrift(null)} />)}
    </>
  );
}
