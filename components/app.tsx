"use client";

import { useEffect, useState } from "react";
import { memory, nextUp, type Habit } from "@/lib/habits";
import { sync, useStore } from "@/lib/store";
import { language, loadWords, t } from "@/lib/words";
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
  useEffect(() => {
    sync();
    // A nudge tapped while the app is already open.
    const heard = (event: MessageEvent) => {
      if (event.data === "nudge") location.hash = "nudge";
    };
    navigator.serviceWorker?.addEventListener("message", heard);
    return () => navigator.serviceWorker?.removeEventListener("message", heard);
  }, []);
  const [, setLoaded] = useState("en");
  const wanted = store?.language;
  useEffect(() => {
    // If a language can't be loaded, the app still opens in English.
    if (wanted && wanted !== language()) loadWords(wanted).then(() => setLoaded(wanted), () => setLoaded("failed"));
  }, [wanted]);
  if (!store) return null;

  const talk = () => setTalking(true);
  const start = () => {
    const habit = nextUp(store.habits, store.logs) ?? store.habits[0];
    if (habit) setDrift({ habit, app: store.apps[0] ? t(store.apps[0]) : t("Your phone"), open: false });
  };
  const habit = store.habits.find((item) => `habit/${item.id}` === decodeURIComponent(screen));
  // Opened from a notification, so go straight to the nudge.
  const called = screen === "nudge" && !drift ? (nextUp(store.habits, store.logs) ?? store.habits[0]) : undefined;
  const nudge = drift ?? (called && { habit: called, app: store.apps.length === 1 ? t(store.apps[0]) : t("Scrolling"), open: true });
  const covered = talking || !!nudge;

  return (
    <>
      <div key={habit?.id ?? `${screen}-${store.comebacks}`} inert={covered} className="fade absolute inset-0">
        {habit ? <HabitScreen habit={habit} store={store} go={go} onTalk={talk} />
          : screen === "settings" ? <Settings store={store} go={go} onDrift={start} />
          : store.habits.length ? <Today store={store} go={go} onTalk={talk} onDrift={start} />
          : <Start onTalk={talk} />}
      </div>
      {talking && <Talk first={!store.habits.length} onClose={() => setTalking(false)} />}
      {nudge && (nudge.open
        ? <Nudge habit={nudge.habit} logs={store.logs} app={nudge.app} comebacks={store.comebacks} onClose={() => { setDrift(null); go(""); }} />
        : <Notification habit={nudge.habit} app={nudge.app} note={memory(nudge.habit, store.logs)} onOpen={() => setDrift({ ...nudge, open: true })} onDismiss={() => setDrift(null)} />)}
    </>
  );
}
