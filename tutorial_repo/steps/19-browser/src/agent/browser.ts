// browser.ts: open pages, look at them, click and type.
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { startBrowser, type Cdp } from "./cdp";
import type { Config } from "./config";
import { checkAddress } from "./safety";
import { pageToText, type PageElement } from "./snapshot";

export class Browser {
  elements = new Map<number, PageElement>(); // what the agent can use right now
  url = "about:blank";
  private numbers = new Map<string, number>();
  private tabs: string[] = []; // the newest tab is the one we use
  private notes: string[] = []; // what happened since the last look

  private constructor(
    private cdp: Cdp,
    private practiceSite?: string,
  ) {
    cdp.onEvent = (method, params, tab) => {
      if (method === "Target.attachedToTarget") {
        this.tabs.push(params.sessionId);
        void this.prepareTab(params.sessionId);
      }
      if (method === "Target.detachedFromTarget") {
        this.tabs = this.tabs.filter((id) => id !== params.sessionId);
      }
      if (method === "Fetch.requestPaused") void this.checkRequest(params, tab);
      if (method === "Page.javascriptDialogOpening") {
        // A question such as "Really delete?" blocks the page, so answer it: no.
        const accept =
          params.type === "alert" || params.type === "beforeunload";
        const answer = accept ? "OK" : "Cancel";
        this.notes.push(
          `The page asked "${params.message}". Answer: ${answer}`,
        );
        void cdp.send("Page.handleJavaScriptDialog", { accept }, tab);
      }
    };
  }

  static async start({ home, practiceSite }: Config): Promise<Browser> {
    const cdp = await startBrowser(path.join(home, "browser"));
    const browser = new Browser(cdp, practiceSite);
    await cdp.send("Browser.setDownloadBehavior", { behavior: "deny" });
    // Connect us to every tab, also to new ones, before it loads anything.
    await cdp.send("Target.setAutoAttach", {
      autoAttach: true,
      waitForDebuggerOnStart: true,
      flatten: true,
      filter: [{ type: "page" }],
    });
    return browser;
  }

  get closed(): boolean {
    return this.cdp.closed;
  }

  close(): Promise<void> {
    return this.cdp.close();
  }

  /** Send a command to the current tab. */
  private call(method: string, params = {}): Promise<any> {
    return this.cdp.send(method, params, this.tabs.at(-1));
  }

  private async prepareTab(tab: string): Promise<void> {
    const pages = { patterns: [{ resourceType: "Document" }] };
    await Promise.all([
      this.cdp.send("Page.enable", {}, tab),
      this.cdp.send("Accessibility.enable", {}, tab),
      this.cdp.send("Fetch.enable", pages, tab), // ask us before loading a page
      this.cdp.send("Runtime.runIfWaitingForDebugger", {}, tab),
    ]).catch(() => {}); // the tab may be closed again already
  }

  /** Every page is checked before it loads, also when another page sends us there. */
  private async checkRequest(params: any, tab?: string): Promise<void> {
    const { requestId, request } = params;
    try {
      await checkAddress(request.url, this.practiceSite);
      await this.cdp.send("Fetch.continueRequest", { requestId }, tab);
    } catch (err) {
      this.notes.push((err as Error).message);
      const refuse = { requestId, errorReason: "AccessDenied" };
      await this.cdp.send("Fetch.failRequest", refuse, tab).catch(() => {});
    }
  }

  async open(url: string, signal?: AbortSignal): Promise<void> {
    await checkAddress(url, this.practiceSite);
    if (!this.tabs.length) {
      await this.cdp.send("Target.createTarget", { url: "about:blank" });
    }
    const tooLong = { errorText: "it takes too long" };
    const { errorText } = await Promise.race([
      this.call("Page.navigate", { url }),
      sleep(20_000, tooLong, { signal }),
    ]);
    if (!errorText) return;
    const reason = this.notes.splice(0).join(" ") || errorText;
    throw new Error(`Cannot open ${url}: ${reason}`);
  }

  /** Wait until the page is ready, then return it as text. */
  async read(signal?: AbortSignal): Promise<string> {
    let before = "";
    // Pages go on changing after they have loaded. Two equal looks in a row mean: ready.
    for (let i = 0; i < 25; i++) {
      await sleep(300, null, { signal });
      if (this.closed || !this.tabs.length) {
        throw new Error(
          "The user closed the page. Open it again if you need it.",
        );
      }
      const text = await this.look().catch(() => ""); // "": between two pages
      if (text && text === before) break;
      before = text;
    }
    return [...this.notes.splice(0), before].join("\n");
  }

  private async look(): Promise<string> {
    const { frame } = (await this.call("Page.getFrameTree")).frameTree;
    const { nodes } = await this.call("Accessibility.getFullAXTree");
    // An element keeps its number, and a number is never used again. So a number from an
    // older look still means the same element, or nothing.
    const { text, elements } = pageToText(nodes, (node) => {
      const key = `${frame.loaderId} ${node}`;
      const number = this.numbers.get(key) ?? this.numbers.size + 1;
      this.numbers.set(key, number);
      return number;
    });
    this.elements = elements;
    this.url = frame.url;
    return text;
  }

  async click({ node }: PageElement): Promise<void> {
    const element = { backendNodeId: node };
    await this.call("DOM.scrollIntoViewIfNeeded", element);
    const { quads } = await this.call("DOM.getContentQuads", element);
    if (!quads[0]) throw new Error("This element has no place on the screen");
    const [left, top, , , right, bottom] = quads[0];
    const mouse = {
      x: (left + right) / 2,
      y: (top + bottom) / 2,
      button: "left",
      clickCount: 1,
    };
    for (const type of ["mousePressed", "mouseReleased"]) {
      await this.call("Input.dispatchMouseEvent", { type, ...mouse });
    }
  }

  async type(
    { node }: PageElement,
    text: string,
    submit: boolean,
  ): Promise<void> {
    const element = { backendNodeId: node };
    const described = await this.call("DOM.describeNode", element);
    if (described.node.attributes?.includes("password")) {
      throw new Error(
        "This is a password field. Ask the user to type it in the browser window.",
      );
    }
    await this.call("DOM.focus", element);
    const key = (type: string, more: object) =>
      this.call("Input.dispatchKeyEvent", { type, ...more });
    await key("keyDown", { commands: ["selectAll"] }); // replace the old text
    await this.call("Input.insertText", { text });
    if (!submit) return;
    const enter = { key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 };
    await key("keyDown", { ...enter, text: "\r" });
    await key("keyUp", enter);
  }
}
