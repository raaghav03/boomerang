import { useCallback, useEffect, useRef, useState } from "react";
import { call } from "./account";
import { language, t } from "./words";

const MAX_SECONDS = 28;

/** Records from the microphone. "level" is the live volume from 0 to 1, for the moving bars. */
export function useRecorder(onDone: (audio: File) => void) {
  const [listening, setListening] = useState(false);
  const [level, setLevel] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const cancelled = useRef(false);
  const alive = useRef(true);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  /** Returns false if the microphone isn't available. */
  const start = useCallback(async () => {
    cancelled.current = false;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return false;
    }
    if (cancelled.current || !alive.current) {
      stream.getTracks().forEach((track) => track.stop());
      return true;
    }
    const context = new AudioContext();
    const meter = context.createAnalyser();
    meter.fftSize = 512;
    context.createMediaStreamSource(stream).connect(meter);
    const samples = new Uint8Array(meter.fftSize);
    const reading = setInterval(() => {
      meter.getByteTimeDomainData(samples);
      const loudness = Math.sqrt(samples.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / samples.length);
      setLevel(Math.min(1, loudness * 5));
    }, 80);

    const chunks: Blob[] = [];
    const current = new MediaRecorder(stream);
    const limit = setTimeout(() => current.state === "recording" && current.stop(), MAX_SECONDS * 1000);
    current.ondataavailable = (event) => chunks.push(event.data);
    current.onstop = () => {
      clearTimeout(limit);
      clearInterval(reading);
      context.close();
      stream.getTracks().forEach((track) => track.stop());
      setListening(false);
      setLevel(0);
      if (cancelled.current) return;
      const type = current.mimeType.split(";")[0];
      done.current(new File(chunks, type.includes("mp4") ? "voice.mp4" : "voice.webm", { type }));
    };
    recorder.current = current;
    current.start();
    setListening(true);
    return true;
  }, []);

  const stop = useCallback(() => recorder.current?.state === "recording" && recorder.current.stop(), []);
  const cancel = useCallback(() => {
    cancelled.current = true;
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      cancel();
    };
  }, [cancel]);

  return { listening, level, start, stop, cancel };
}

/** Speaks text with Sarvam. Each line is only paid for once per visit. */
const spoken = new Map<string, string>();
let player: HTMLAudioElement | null = null;

export async function say(text: string) {
  let audio = spoken.get(text);
  if (!audio) {
    const response = await call("/api/speak", { method: "POST", body: JSON.stringify({ text, language: language() }) });
    const data = await response.json();
    if (!response.ok) throw new Error(t(data.error));
    audio = data.audio as string;
    spoken.set(text, audio);
  }
  hush();
  player = new Audio(`data:audio/mpeg;base64,${audio}`);
  await player.play().catch(() => {}); // Browsers may block sound until the next tap.
}

export const hush = () => player?.pause();

/** Sends a form and returns the answer, or throws a message that is safe to show. */
export async function post<T>(url: string, fields: Record<string, string | File>): Promise<T> {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  let response: Response;
  try {
    response = await call(url, { method: "POST", body: form });
  } catch {
    throw new Error(t("You seem to be offline. Try again in a moment."));
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(t(data.error ?? "Something went wrong. Try again?"));
  return data as T;
}
