import type { State } from "./store";
import { t } from "./words";

type Account = { key: string; driftKey: string };
const KEY = "boomerang-account";
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

let joining: Promise<Account> | null = null;
let current: () => State = () => {
  throw new Error("Not ready");
};

export function account(): Account | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    return null;
  }
}

/** This device's secret, asking the server for one the first time. */
function join(): Promise<Account> {
  const known = account();
  if (known) return Promise.resolve(known);
  joining ??= fetch("/api/me", { method: "POST", body: JSON.stringify({ saved: current(), timezone: zone() }) })
    .then(async (response) => {
      if (!response.ok) throw new Error(t("I couldn't connect. Try again in a moment."));
      const made: Account = await response.json();
      localStorage.setItem(KEY, JSON.stringify(made));
      return made;
    })
    .finally(() => (joining = null));
  return joining;
}

/** Like fetch, but signed in. If the server has forgotten this device, it joins again once. */
export async function call(url: string, init: RequestInit = {}): Promise<Response> {
  const send = async () => fetch(url, { ...init, headers: { ...init.headers, authorization: `Bearer ${(await join()).key}` } });
  const response = await send();
  if (response.status !== 401) return response;
  localStorage.removeItem(KEY);
  return send();
}

let timer: ReturnType<typeof setTimeout> | undefined;

/** Copies what's saved here to the server, a moment after the last change. If it fails, the next change or visit sends it. */
export function copyToServer(read: () => State, delay = 600) {
  current = read;
  clearTimeout(timer);
  timer = setTimeout(() => call("/api/me", { method: "PUT", body: JSON.stringify({ saved: read(), timezone: zone() }) }).catch(() => {}), delay);
}

/** Deletes the server's copy. Throws if it couldn't, so nobody is told it's gone when it isn't. */
export async function forget() {
  clearTimeout(timer);
  const known = account();
  if (known) {
    const response = await fetch("/api/me", { method: "DELETE", headers: { authorization: `Bearer ${known.key}` } });
    if (!response.ok) throw new Error(t("I couldn't delete it just now. Try again?"));
  }
  localStorage.removeItem(KEY);
}

const canNotify = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
export const notifySupport = () => (!canNotify() ? "unsupported" : Notification.permission === "denied" ? "blocked" : "ready");

/** Asks for permission, then sends a first notification. Must run from a tap. */
export async function allowNotifications(publicKey: string) {
  if ((await Notification.requestPermission()) !== "granted") throw new Error(t("Notifications are off for Boomerang. You can allow them in your phone's settings."));
  await navigator.serviceWorker.register("/sw.js");
  const worker = await navigator.serviceWorker.ready;
  const subscription = (await worker.pushManager.getSubscription()) ?? (await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey }));
  const response = await call("/api/push", { method: "POST", body: JSON.stringify(subscription) });
  if (!response.ok) throw new Error(t((await response.json()).error));
}
