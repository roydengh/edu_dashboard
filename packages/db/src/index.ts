import { env } from "@my-better-t-app/env/server";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema";

export function createDb() {
  const client = postgres(env.DATABASE_URL);

  return drizzle({ client, schema });
}

export const db = createDb();
