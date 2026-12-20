// browser-tools.ts: four tools with which the agent uses a browser.
import { Browser } from "./browser";
import type { Config } from "./config";
import type { PageElement } from "./snapshot";
import { textArg, type Tool, type ToolArgs } from "./tools";
import { isNewAddress, noteAddresses, part, type SeenAddresses } from "./web";

// One browser for the whole program. It starts with the first browser_open.
let browser: Browser | undefined;

function openBrowser(): Browser {
  if (browser && !browser.closed) return browser;
  throw new Error("No page is open. Use browser_open first.");
}

/** Call this before the program ends. */
export async function closeBrowser(): Promise<void> {
  if (browser && !browser.closed) await browser.close();
}

const findElement = (args: ToolArgs) =>
  browser?.elements.get(Number(args.element));

function needElement(args: ToolArgs): PageElement {
  const found = findElement(args);
  if (found) return found;
  throw new Error(`There is no [${args.element}] on the page. Read it again.`);
}

/** What the user must know before saying yes. It comes from the page, not the model. */
function describe(args: ToolArgs): string {
  const { role, name } = needElement(args);
  return `${role} "${name}" on ${browser?.url}`;
}

const ELEMENT = {
  type: "number",
  description: 'Its number, for example 4 for [4] button "Search"',
};

export function browserTools(config: Config, seen: SeenAddresses): Tool[] {
  /** Every tool ends with this: the model must see what its action did. */
  async function showPage(signal?: AbortSignal, from = 0): Promise<string> {
    const tab = openBrowser();
    const text = await tab.read(signal);
    noteAddresses(seen, tab.url);
    return `Address: ${tab.url}\n${part(text, from)}`;
  }

  return [
    {
      name: "browser_open",
      description:
        "Open an address in a browser that the user can see. Use it when read_page " +
        "is not enough: for pages that need JavaScript, and to click or type. " +
        "All browser tools return the page as text. What you can use has a number.",
      parameters: {
        type: "object",
        properties: { url: { type: "string" } },
        required: ["url"],
      },
      needsApproval: ({ url }) => isNewAddress(seen, url),
      async run(args, { signal }) {
        const url = textArg(args, "url");
        if (!browser || browser.closed) browser = await Browser.start(config);
        await browser.open(url, signal);
        return showPage(signal);
      },
    },
    {
      name: "browser_read",
      description:
        "Read the open page again, for example when it was still loading, or " +
        "after the user did something in the browser.",
      parameters: {
        type: "object",
        properties: {
          from: {
            type: "number",
            description: "For long pages: the character to start at",
          },
        },
      },
      run: (args, { signal }) => showPage(signal, Number(args.from ?? 0)),
    },
    {
      name: "browser_click",
      description: "Click an element of the open page.",
      parameters: {
        type: "object",
        properties: { element: ELEMENT },
        required: ["element"],
      },
      // A link only opens a page. A button can buy, send or delete something.
      needsApproval: (args) => {
        const element = findElement(args);
        return element !== undefined && element.role !== "link";
      },
      explain: (args) => `Click the ${describe(args)}`,
      async run(args, { signal }) {
        await openBrowser().click(needElement(args));
        return showPage(signal);
      },
    },
    {
      name: "browser_type",
      description: "Type into a field of the open page. Replaces its old text.",
      parameters: {
        type: "object",
        properties: {
          element: ELEMENT,
          text: { type: "string" },
          submit: {
            type: "boolean",
            description: "true: press Enter after it",
          },
        },
        required: ["element", "text"],
      },
      // Always: a page can send away every letter while it is typed.
      needsApproval: (args) => findElement(args) !== undefined,
      explain: (args) =>
        `Type into the ${describe(args)}${args.submit ? ", then press Enter" : ""}`,
      async run(args, { signal }) {
        const text = textArg(args, "text");
        const submit = args.submit === true;
        await openBrowser().type(needElement(args), text, submit);
        return showPage(signal);
      },
    },
  ];
}
