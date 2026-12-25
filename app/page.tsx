"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Entry, TalkResult } from "@/lib/log";

type Saved = Entry & { id: string; at: string };

const STORE = "boomerang-logs";
const MAX_SECONDS = 28;

export default function Home() {
  const [logs, setLogs] = useState<Saved[]>([]);
  const [status, setStatus] = useState<"idle" | "listening" | "thinking">("idle");
  const [result, setResult] = useState<TalkResult | null>(null);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    try {
      setLogs(JSON.parse(localStorage.getItem(STORE) ?? "[]"));
    } catch {
      localStorage.removeItem(STORE);
    }
  }, []);

  function save(next: Saved[]) {
    setLogs(next);
    localStorage.setItem(STORE, JSON.stringify(next));
  }

  function play(audio: string) {
    player.current?.pause();
    player.current = new Audio(`data:audio/mpeg;base64,${audio}`);
    player.current.play().catch(() => {}); // If the browser blocks it, the replay button still works.
  }

  async function send(input: { audio: File } | { text: string }) {
    setStatus("thinking");
    setError("");
    const form = new FormData();
    if ("audio" in input) form.set("audio", input.audio);
    else form.set("text", input.text);
    form.set("habits", JSON.stringify([...new Set(logs.map((log) => log.habit))]));
    try {
      const response = await fetch("/api/talk", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      const talk = data as TalkResult;
      const at = new Date().toISOString();
      save([...talk.entries.map((entry) => ({ ...entry, id: crypto.randomUUID(), at })), ...logs]);
      setResult(talk);
      setText("");
      if (talk.audio) play(talk.audio);
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : "Something went wrong. Try again?");
    } finally {
      setStatus("idle");
    }
  }

  async function listen() {
    setError("");
    player.current?.pause();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("I can't hear you. Allow the microphone, or type it below.");
      return;
    }
    const chunks: Blob[] = [];
    const current = new MediaRecorder(stream);
    const timer = setTimeout(() => current.stop(), MAX_SECONDS * 1000);
    current.ondataavailable = (event) => chunks.push(event.data);
    current.onstop = () => {
      clearTimeout(timer);
      stream.getTracks().forEach((track) => track.stop());
      const type = current.mimeType.split(";")[0];
      send({ audio: new File(chunks, type.includes("mp4") ? "log.mp4" : "log.webm", { type }) });
    };
    recorder.current = current;
    current.start();
    setStatus("listening");
  }

  const listening = status === "listening";

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-8 px-5 py-10">
      <h1 className="text-2xl font-semibold">Boomerang</h1>

      <section className="flex flex-col items-center gap-4 text-center">
        <Button
          aria-label={listening ? "Stop and save" : "Start talking"}
          disabled={status === "thinking"}
          onClick={() => (listening ? recorder.current?.stop() : listen())}
          className="size-28 rounded-full"
        >
          {listening ? <Square className="size-9" /> : <Mic className="size-10" />}
        </Button>
        <p aria-live="polite" className="text-lg">
          {listening ? "Listening. Tap when you're done." : status === "thinking" ? "Got it, one second..." : "What did you do?"}
        </p>
        <form
          className="flex w-full gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (text.trim()) send({ text });
          }}
        >
          <input
            aria-label="Or type it"
            placeholder="Or type it"
            maxLength={1000}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="h-11 min-w-0 flex-1 rounded-lg border border-input px-3 text-base"
          />
          <Button type="submit" className="h-11 px-4 text-base" disabled={status !== "idle" || !text.trim()}>Save</Button>
        </form>
        {error && <p role="alert" className="text-destructive">{error}</p>}
      </section>

      {result && (
        <section className="space-y-2 rounded-xl bg-muted p-4">
          <p className="text-muted-foreground">You said: {result.said}</p>
          <div className="flex items-start justify-between gap-3">
            <p className="text-lg font-medium">{result.reply}</p>
            {result.audio && <Button variant="ghost" className="size-11" aria-label="Play the reply" onClick={() => play(result.audio!)}><Volume2 className="size-5" /></Button>}
          </div>
        </section>
      )}

      {logs.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">Your logs</h2>
          <ul className="divide-y">
            {logs.map((log) => (
              <li key={log.id} className="flex items-start justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">{log.habit}{log.minutes ? `, ${log.minutes} min` : ""}</p>
                  {(log.start || log.detail) && <p>{[log.start && log.end && `${log.start} to ${log.end}`, log.detail].filter(Boolean).join(", ")}</p>}
                  {log.remember && <p className="text-muted-foreground">Next time: {log.remember}</p>}
                </div>
                <Button variant="ghost" className="size-11" aria-label={`Delete ${log.habit} log`} onClick={() => save(logs.filter((l) => l.id !== log.id))}><X className="size-5" /></Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
