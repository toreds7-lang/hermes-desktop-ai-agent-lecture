// Exercise 8 (after lesson 14): "Always allow" without giving everything away.
import type { ApprovalRequest } from "../../steps/14-approval/src/agent/loop";

export type Answer = "once" | "always" | "deny";

/** Commands that must be asked about every time. */
const DANGEROUS = /\b(rm|del|erase|rd|rmdir|format|shutdown|curl|wget)\b/i;

/** Remembers for which tools the user clicked "Always allow" in this conversation. */
export class ApprovalPolicy {
  // TODO: you need a place to remember things.

  /** Must we ask the user? */
  mustAsk(request: ApprovalRequest): boolean {
    // TODO
    // - write_file: "always" covers every later write_file.
    // - run_command: "always" covers only exactly the same command. A yes to
    //   "node report.js" is not a yes to every command in the world.
    // - A DANGEROUS command must be asked about every time.
    throw new Error("not written yet");
  }

  /** Store the user's answer. Returns true if the tool may run now. */
  record(request: ApprovalRequest, answer: Answer): boolean {
    // TODO
    throw new Error("not written yet");
  }
}
