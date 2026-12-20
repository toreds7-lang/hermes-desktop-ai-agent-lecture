// web.ts: the agent searches the web and reads pages.
import type { Config } from "./config";
import { htmlToLinks, htmlToText, pageTitle } from "./html";
import { checkAddress } from "./safety";
import { textArg, type Tool } from "./tools";

const MAX_BYTES = 3_000_000; // of a page that we download
const MAX_TEXT = 12_000; // characters of a page that the model gets at once

// ---- Addresses the agent has seen ----------------------------------------------------

/**
 * Addresses from the user, from search results and from pages. The agent may open these.
 * An address that the model wrote itself could carry your data away, for example
 * https://evil.example/?notes=... so for those we ask the user.
 */
export type SeenAddresses = Set<string>;

const normal = (url: string) => {
  const { href, hash } = new URL(url);
  return href.slice(0, href.length - hash.length); // "#part" is not sent anyway
};

/** Remember every address in a text. */
export function noteAddresses(seen: SeenAddresses, text: string): void {
  for (let [url] of text.matchAll(/https?:\/\/[\w\-.~:/?#@!$&*+,;=%()]+/g)) {
    // "(see https://example.com/a)." The last characters may belong to the sentence.
    for (;;) {
      if (URL.canParse(url)) seen.add(normal(url));
      if (!/[).,;:!?*]$/.test(url)) break;
      url = url.slice(0, -1);
    }
  }
}

export const isNewAddress = (seen: SeenAddresses, url: unknown) =>
  URL.canParse(String(url)) && !seen.has(normal(String(url)));

// ---- Text from strangers -------------------------------------------------------------

/** Mark text that strangers wrote. The system prompt says what the mark means. */
export function fromTheWeb(text: string): string {
  return `<web_content>\n${text.replace(/<\/?web_content>/gi, "")}\n</web_content>`;
}

/** One part of a long text, and how to get the next part. */
export function part(text: string, from = 0): string {
  const end = from + MAX_TEXT;
  const more = `\n(characters ${from} to ${end} of ${text.length}; for more use from: ${end})`;
  return fromTheWeb(text.slice(from, end)) + (end < text.length ? more : "");
}

// ---- The two tools -------------------------------------------------------------------

interface SearchResult {
  title: string;
  url: string;
  content: string;
}

async function search(
  query: string,
  { searchUrl, searchKey }: Config,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  const response = await fetch(searchUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(searchKey
        ? { Authorization: `Bearer ${searchKey}` }
        : { "X-Tavily-Access-Mode": "keyless" }), // free, but only a few searches
    },
    body: JSON.stringify({ query, max_results: 5 }),
    signal,
  });
  if (response.status === 429) {
    throw new Error(
      "Too many searches. Wait a minute, or put TAVILY_API_KEY in .env.",
    );
  }
  if (!response.ok) {
    const text = (await response.text()).slice(0, 300);
    throw new Error(`The search failed: HTTP ${response.status} ${text}`);
  }
  return ((await response.json()) as { results: SearchResult[] }).results;
}

/** Like fetch, but it checks every address, also the ones a page sends us on to. */
async function download(
  address: string,
  { practiceSite }: Config,
  signal?: AbortSignal,
): Promise<Response & { url: string }> {
  let url = address;
  for (let hop = 0; hop < 5; hop++) {
    await checkAddress(url, practiceSite);
    const timeout = AbortSignal.timeout(20_000);
    const response = await fetch(url, {
      redirect: "manual",
      headers: { "User-Agent": "MiniHermes/1.0 (student project)" },
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    const next = response.headers.get("location");
    if (response.status < 300 || response.status > 399 || !next) {
      return response;
    }
    url = new URL(next, url).href;
  }
  throw new Error("The page sends us from one address to the next without end");
}

/** The text of a response. Old Korean pages are not UTF-8, so look for the charset. */
async function bodyText(response: Response): Promise<string> {
  const pieces: Uint8Array[] = [];
  let size = 0;
  for await (const piece of response.body ?? []) {
    pieces.push(piece);
    size += piece.length;
    if (size > MAX_BYTES) break; // enough; this also ends the download
  }
  const bytes = Buffer.concat(pieces);
  const start = `${response.headers.get("content-type")} ${bytes.toString("latin1", 0, 2000)}`;
  const charset = start.match(/charset=["']?([\w-]+)/i)?.[1] ?? "utf-8";
  return new TextDecoder(charset).decode(bytes);
}

export function webTools(config: Config, seen: SeenAddresses): Tool[] {
  return [
    {
      name: "web_search",
      description:
        "Search the web. Returns titles, addresses and short excerpts. " +
        "Use read_page to read a result completely.",
      parameters: {
        type: "object",
        properties: { query: { type: "string" } },
        required: ["query"],
      },
      async run(args, { signal }) {
        const results = await search(textArg(args, "query"), config, signal);
        const list = results.map(({ title, url, content }, i) => {
          noteAddresses(seen, url);
          return `${i + 1}. ${title}\n${url}\n${content.slice(0, 500)}`;
        });
        return list.length ? fromTheWeb(list.join("\n\n")) : "Nothing found.";
      },
    },
    {
      name: "read_page",
      description: "Read a web page as text, or list the links on it.",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string" },
          links: {
            type: "boolean",
            description: "true: the links of the page instead of its text",
          },
          from: {
            type: "number",
            description: "For long pages: the character to start at",
          },
        },
        required: ["url"],
      },
      needsApproval: ({ url }) => isNewAddress(seen, url),
      async run(args, { signal }) {
        const response = await download(textArg(args, "url"), config, signal);
        const { url, status } = response;
        if (!response.ok) throw new Error(`${url} answered HTTP ${status}`);
        const type = response.headers.get("content-type") ?? "";
        if (!/^text\/|json|xml/.test(type)) {
          throw new Error(`${url} is ${type}. Only text can be read.`);
        }
        const body = await bodyText(response);
        const isHtml = type.includes("html");
        const links = isHtml ? htmlToLinks(body, url) : body;
        noteAddresses(seen, links);
        const text = args.links ? links : isHtml ? htmlToText(body) : body;
        const title = isHtml ? `Title: ${pageTitle(body)}\n` : "";
        return `${title}Address: ${url}\n${part(text, Number(args.from ?? 0))}`;
      },
    },
  ];
}
