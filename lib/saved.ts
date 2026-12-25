import { z } from "zod";
import { CODES } from "./languages";

const text = (max: number) => z.string().max(max);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const Habit = z.object({
  id: text(60), name: text(40), days: z.array(z.number().int().min(0).max(6)).max(7), perWeek: z.number().int().min(1).max(7).nullable(),
  minutes: z.number().nullable(), tiny: text(60), color: z.number().int().min(0), created: day, english: text(40).nullish(),
});
const Log = z.object({
  id: text(60), habitId: text(60), habit: text(40), day, start: text(5).nullable(), end: text(5).nullable(), minutes: z.number().nullable(),
  detail: text(120).nullable(), difficulty: z.enum(["easy", "okay", "hard"]).nullable(), remember: text(100).nullable(), due: day.nullable(),
});

/** Everything someone has told Boomerang. Kept on their device and copied to the server for nudges. */
export const Saved = z.object({
  habits: z.array(Habit).max(100),
  logs: z.array(Log).max(5000),
  comebacks: z.number().int().min(0),
  words: z.array(text(60)).max(50),
  apps: z.array(text(40)).max(20),
  /** Seconds to wait after an app opens before nudging. */
  wait: z.union([z.literal(20), z.literal(300), z.literal(600), z.literal(900)]).default(300),
  language: z.enum(CODES).default("en"),
  example: z.boolean(),
});
export type Saved = z.infer<typeof Saved>;
