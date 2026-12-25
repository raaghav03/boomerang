"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Share } from "lucide-react";
import { account, allowNotifications, call, notifySupport } from "@/lib/account";
import { setWait, type State } from "@/lib/store";

type Status = { notifications: boolean; driftEvent: string | null; driftAt: string | null; publicKey: string };

const button = "press mt-3 h-13 w-full rounded-full bg-ink text-lg font-semibold text-white";
const WAITS = [[20, "20 sec, to test"], [300, "5 min"], [600, "10 min"], [900, "15 min"]] as const;

function ago(date: string) {
  const minutes = Math.floor((Date.now() - Date.parse(date)) / 60_000);
  return minutes < 1 ? "just now" : minutes < 60 ? `${minutes} min ago` : minutes < 1440 ? `${Math.floor(minutes / 60)} h ago` : `${Math.floor(minutes / 1440)} days ago`;
}

function Step({ number, done, title, children }: { number: number; done: boolean; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3.5">
      <span className={`grid size-8 shrink-0 place-items-center rounded-full font-bold ${done ? "bg-[#17a34a] text-white" : "bg-paper"}`}>{done ? <Check aria-label="Done" className="size-4" strokeWidth={3.5} /> : number}</span>
      <div className="min-w-0 flex-1 pt-0.5"><h3 className="text-lg font-bold">{title}</h3>{children}</div>
    </li>
  );
}

function CopyLink({ event }: { event: "opened" | "closed" }) {
  const [copied, setCopied] = useState(false);
  return (
    <button className="press flex h-13 flex-1 items-center justify-center gap-2 rounded-full bg-paper font-semibold" onClick={async () => {
      const mine = account();
      if (!mine) return;
      await navigator.clipboard.writeText(`${location.origin}/api/drift/${mine.driftKey}/${event}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }}>
      {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}{copied ? "Copied" : event === "opened" ? "Opened link" : "Closed link"}
    </button>
  );
}

/** Three steps that let the iPhone tell Boomerang when you drift. */
export function NudgeSetup({ store }: { store: State }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    let open = true;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      call("/api/me").then(async (response) => {
        if (!open) return;
        if (response.ok) setStatus(await response.json());
        else setError("I can't check your nudges right now. Try again in a moment.");
      }, () => open && setError("I can't check your nudges right now. Try again in a moment."));
    };
    check();
    // Coming back from Shortcuts shows whether it worked.
    document.addEventListener("visibilitychange", check);
    return () => {
      open = false;
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  const phone = /iPhone|iPad/.test(navigator.userAgent);
  const installed = matchMedia("(display-mode: standalone)").matches;
  const support = notifySupport();

  async function allow() {
    if (!status) return;
    setBusy(true);
    setError("");
    try {
      await allowNotifications(status.publicKey);
      setStatus({ ...status, notifications: true });
      setSent(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That didn't work. Try again?");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-[32px] bg-white p-6 shadow-card">
      <h2 className="text-xl font-bold">Bring me back automatically</h2>
      <p className="mt-1 text-soft">Your iPhone tells Boomerang when you open a distracting app. If you&apos;re still there after a while, you get a nudge. At most three a day.</p>
      {error && <p role="alert" className="mt-4 rounded-2xl bg-[#ffe4d6] px-4 py-3 text-[#8a2c06]">{error}</p>}

      {phone && !installed ? (
        <div className="mt-5 rounded-3xl bg-paper p-5">
          <h3 className="text-lg font-bold">First, add Boomerang to your Home Screen</h3>
          <p className="mt-1">Tap <Share aria-label="Share" className="mx-0.5 mb-1 inline size-5" /> in your browser, then <b>Add to Home Screen</b>. Open Boomerang from there and come back to this page.</p>
          <p className="mt-2 text-soft">iPhones only allow notifications that way. It starts empty, so say your habits again there.</p>
        </div>
      ) : (
        <ol className="mt-5 space-y-6">
          <Step number={1} done={!!status?.notifications && support === "ready"} title="Allow notifications">
            {support === "ready" ? <button disabled={busy || !status} className={button} onClick={allow}>{busy ? "One second" : status?.notifications ? "Send a test" : "Allow"}</button>
              : <p className="mt-1 text-soft">{support === "blocked" ? "They're off for Boomerang. Turn them on in your phone's settings, under Notifications." : "This browser can't show notifications."}</p>}
            {sent && <p role="status" className="mt-2 text-soft">Sent. It should appear in a few seconds.</p>}
          </Step>
          <Step number={2} done={!!status?.driftAt} title="Connect your iPhone">
            <p className="mt-1">In <b>Shortcuts</b>, open <b>Automation</b> and make two:</p>
            <ol className="mt-2 list-disc space-y-1 pl-5">
              <li><b>App</b>, pick your distracting apps, <b>Is Opened</b>, <b>Run Immediately</b></li>
              <li>The same apps again, with <b>Is Closed</b></li>
            </ol>
            <p className="mt-2">For each, add the action <b>Get Contents of URL</b> and paste its link.</p>
            <div className="mt-3 flex gap-2"><CopyLink event="opened" /><CopyLink event="closed" /></div>
            <p className="mt-2 text-soft">Keep these links to yourself.</p>
            {status?.driftAt && <p className="mt-3 rounded-2xl bg-[#d5f3de] px-4 py-3 text-[#0b6a30]">Working. An app {status.driftEvent} {ago(status.driftAt)}.</p>}
          </Step>
          <Step number={3} done={false} title="How long before a nudge?">
            <div className="mt-3 grid grid-cols-2 gap-2">
              {WAITS.map(([seconds, label]) => <button key={seconds} aria-pressed={store.wait === seconds} className={`press h-12 rounded-full font-semibold ${store.wait === seconds ? "bg-ink text-white" : "bg-paper"}`} onClick={() => setWait(seconds)}>{label}</button>)}
            </div>
          </Step>
        </ol>
      )}
    </section>
  );
}
