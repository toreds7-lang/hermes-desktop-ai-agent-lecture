// safety.ts: keep file tools inside the workspace.
import path from "node:path";

/** Turn a path from the model into a full path, or refuse if it leaves the workspace. */
export function resolveInside(workspace: string, requested: string): string {
  const root = path.resolve(workspace);
  const full = path.resolve(root, requested);
  const relative = path.relative(root, full); // "../x" or another drive is outside
  if (
    relative === ".." ||
    relative.startsWith(".." + path.sep) ||
    path.isAbsolute(relative)
  ) {
    throw new Error(`"${requested}" is outside the workspace`);
  }
  return full;
}
