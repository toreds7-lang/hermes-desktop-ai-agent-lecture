// html.ts: turn a web page into plain text that a model can read.
// Text patterns are enough to learn from. Big projects use a real HTML parser.

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x?)?(\w+);/gi, (all, number, name) => {
    if (!number) return ENTITIES[name.toLowerCase()] ?? all;
    const code = parseInt(name, number === "#" ? 10 : 16);
    return code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
}

// One tag, such as <a href="...">. An attribute may contain ">", so skip quoted parts.
const TAG = /<(\/?[a-z]\w*)(?:"[^"]*"|'[^']*'|[^"'>])*>/gi;

const withoutTags = (html: string) =>
  decodeEntities(html.replace(TAG, "")).replace(/\s+/g, " ").trim();

export function pageTitle(html: string): string {
  return withoutTags(html.match(/<title[^>]*>([^]*?)<\/title/i)?.[1] ?? "");
}

export function htmlToText(html: string): string {
  const simple = html
    .replace(/<!--[^]*?-->/g, "")
    .replace(/<(script|style|noscript|svg)\b[^]*?<\/\1>/gi, "")
    .replace(TAG, "<$1>") // <a href="..."> becomes <a>
    .replace(/\s+/g, " "); // in HTML a line break means nothing
  // Most pages mark their real content. That leaves out menus and advertising.
  const main = simple.match(/<(main|article)>.*<\/\1>/i)?.[0] ?? simple;
  const text = main
    .replace(/<(head|nav|footer)>.*?<\/\1>/gi, "")
    .replace(/<h[1-6]>/gi, "\n\n# ")
    .replace(/<li>/gi, "\n- ")
    .replace(/<\/t[dh]>/gi, " | ") // the cells of a table
    .replace(/<(br|tr)>/gi, "\n")
    .replace(/<\/?(p|div|h[1-6]|ul|ol|table|section)>/gi, "\n")
    .replace(TAG, "");
  return decodeEntities(text)
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Every link as "name: address". `page` is the address of the page itself, because
 *  links are often relative, such as href="/news". */
export function htmlToLinks(html: string, page: string): string {
  const links = new Map<string, string>();
  for (const [, , href = "", label = ""] of html.matchAll(
    /<a\b[^>]*?href=(["'])(.*?)\1[^>]*>([^]*?)<\/a>/gi,
  )) {
    const link = decodeEntities(href);
    if (!URL.canParse(link, page)) continue;
    const { href: address, protocol } = new URL(link, page);
    const name = withoutTags(label);
    if (name && protocol.startsWith("http")) links.set(address, name);
  }
  return [...links].map(([url, name]) => `${name}: ${url}`).join("\n");
}
