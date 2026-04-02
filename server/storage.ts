import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "@shared/schema";
import fs from "fs";
import path from "path";

const DATA_DIR = "/app/data";
const DB_PATH = path.join(DATA_DIR, "db.sqlite");

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  console.log("✅ Created persistent data directory");
}

console.log("✅ Using persistent DB at", DB_PATH);

const sqlite = new Database(DB_PATH);
export const db = drizzle(sqlite, { schema });

// Export the storage object your routes expect
export const storage = { db };
export default storage;
