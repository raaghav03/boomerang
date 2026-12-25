import { integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { PushSubscription } from "web-push";
import type { Saved } from "@/lib/saved";

/** One person on one device. There are no accounts: a secret kept on the device is the login. */
export const people = pgTable("people", {
  id: uuid().primaryKey().defaultRandom(),
  /** The secret, hashed. */
  keyHash: text().notNull().unique(),
  /** A second secret that can only report opening or closing an app. It goes in the iPhone shortcut. */
  driftKey: text().notNull().unique(),
  saved: jsonb().$type<Saved>().notNull(),
  timezone: text().notNull().default("Asia/Kolkata"),
  push: jsonb().$type<PushSubscription>(),
  /** Changes each time an app opens and clears when it closes, so an old timer knows to stop. */
  driftId: uuid(),
  driftAt: timestamp({ withTimezone: true }),
  driftEvent: text(),
  nudgeDay: text(),
  nudgeCount: integer().notNull().default(0),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/** What Sarvam has cost each day, in paise. "who" is a person, or "everyone". */
export const spending = pgTable("spending", { day: text().notNull(), who: text().notNull(), paise: integer().notNull() }, (table) => [primaryKey({ columns: [table.day, table.who] })]);

/** Things the app makes for itself once, such as the keys that sign notifications. */
export const settings = pgTable("settings", { name: text().primaryKey(), value: jsonb().notNull() });
