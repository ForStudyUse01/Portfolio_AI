/**
 * The built-in database: one JSON file plus a folder for uploads, in `.data/` (git-ignored).
 * It needs no account, server or mail provider.
 *
 * shortcut: the whole file is read and rewritten for each change, which is safe for one
 * server process only. Move to SQLite or Supabase before running more than one instance.
 */
import "server-only";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

// Rows are whatever the app inserted; the callers validate them.
export type Row = Record<string, any>;

export interface UserRow {
  id: string;
  email: string;
  password: string;
  full_name: string;
  created_at: string;
}

export interface SessionRow {
  token: string;
  user_id: string;
  signed_in_at: number;
  last_seen_at: number;
}

export interface Data {
  users: UserRow[];
  sessions: SessionRow[];
  tables: Record<string, Row[]>;
}

export const dataDir = () => path.resolve(/* turbopackIgnore: true */ process.env.LOCAL_DATA_DIR || ".data");

const dataFile = () => path.join(dataDir(), "database.json");

export function read(): Data {
  try {
    return JSON.parse(readFileSync(dataFile(), "utf8")) as Data;
  } catch (error) {
    // Only a missing file means "empty". A damaged one must never be overwritten.
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return { users: [], sessions: [], tables: {} };
  }
}

/** Read, change and save without yielding, so two requests cannot overwrite each other. */
export function transaction<T>(change: (data: Data) => T): T {
  const data = read();
  const result = change(data);
  mkdirSync(dataDir(), { recursive: true });
  const temporary = `${dataFile()}.${process.pid}.tmp`;
  writeFileSync(temporary, JSON.stringify(data));
  renameSync(temporary, dataFile());
  return result;
}
