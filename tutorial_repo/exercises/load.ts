// load.ts: lets the same test run against your file or against the solution.
import path from "node:path";
import { pathToFileURL } from "node:url";

export function load<T>(testFolder: string, file: string): Promise<T> {
  const folder = process.env.USE_SOLUTION ? "solutions" : "exercises";
  const name = path.basename(testFolder);
  const full = path.resolve(import.meta.dirname, "..", folder, name, file);
  return import(pathToFileURL(full).href) as Promise<T>;
}
