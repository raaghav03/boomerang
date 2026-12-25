import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

const connect = () => drizzle({ client: neon(process.env.DATABASE_URL!), schema, casing: "snake_case" });
let saved: ReturnType<typeof connect> | undefined;

/** Connects on first use, so the app can be built without a database. */
export const db = () => (saved ??= connect());
