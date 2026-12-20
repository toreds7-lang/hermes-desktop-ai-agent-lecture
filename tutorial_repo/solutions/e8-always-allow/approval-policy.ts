// Exercise 8 (after lesson 14): "Always allow" without giving everything away.
import type { ApprovalRequest } from "../../steps/14-approval/src/agent/loop";

export type Answer = "once" | "always" | "deny";

/** Commands that must be asked about every time. */
const DANGEROUS = /\b(rm|del|erase|rd|rmdir|format|shutdown|curl|wget)\b/i;

/** Remembers for which tools the user clicked "Always allow" in this conversation. */
export class ApprovalPolicy {
  private allowed = new Set<string>();

  /** "Always" means this exact command, or this tool for tools without a command. */
  private key({ name, args }: ApprovalRequest): string {
    return name === "run_command" ? `${name}: ${args.command}` : name;
  }

  /** Must we ask the user? */
  mustAsk(request: ApprovalRequest): boolean {
    const { name, args } = request;
    if (name === "run_command" && DANGEROUS.test(String(args.command))) {
      return true;
    }
    return !this.allowed.has(this.key(request));
  }

  /** Store the user's answer. Returns true if the tool may run now. */
  record(request: ApprovalRequest, answer: Answer): boolean {
    if (answer === "always") this.allowed.add(this.key(request));
    return answer !== "deny";
  }
}
