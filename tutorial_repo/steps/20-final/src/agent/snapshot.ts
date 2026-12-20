// snapshot.ts: turn a page into text. The browser already has a short description of every
// page: the accessibility tree, made for screen readers. It suits a model just as well.

/** One entry of the tree, as Chrome sends it. */
export interface AxNode {
  nodeId: string;
  ignored: boolean;
  childIds?: string[];
  backendDOMNodeId?: number; // the browser's own number for the element
  role?: { value: string };
  name?: { value: string };
  value?: { value: string | number };
  properties?: { name: string; value: { value: unknown } }[];
}

/** Something on the page that the agent can click or type into. */
export interface PageElement {
  node: number;
  role: string;
  name: string;
}

const USABLE = new Set(
  (
    "link button textbox searchbox combobox checkbox radio switch slider spinbutton " +
    "tab option menuitem menuitemcheckbox menuitemradio"
  ).split(" "),
);

/** Lines such as: [4] button "Search". `numberOf` chooses the number in front. */
export function pageToText(
  nodes: AxNode[],
  numberOf: (node: number) => number,
): { text: string; elements: Map<number, PageElement> } {
  const byId = new Map(nodes.map((node) => [node.nodeId, node]));
  const elements = new Map<number, PageElement>();
  const lines: string[] = [];

  function walk(node: AxNode | undefined, mark: string): void {
    if (!node) return;
    const role = node.ignored ? "" : (node.role?.value ?? "");
    const name = node.name?.value.trim().slice(0, 200) ?? "";
    const id = node.backendDOMNodeId;
    if (role === "StaticText") {
      if (name) lines.push(mark + name);
    } else if (USABLE.has(role) && id) {
      const number = numberOf(id);
      elements.set(number, { node: id, role, name });
      const value = node.value?.value ? ` = "${node.value.value}"` : "";
      lines.push(`${mark}[${number}] ${role} "${name}"${value}${states(node)}`);
    } else {
      const inside = role === "heading" ? "# " : mark;
      for (const child of node.childIds ?? []) walk(byId.get(child), inside);
    }
  }
  walk(nodes[0], "");
  return { text: lines.join("\n"), elements };
}

function states({ properties = [] }: AxNode): string {
  return properties
    .filter(({ name }) => /^(checked|selected|disabled)$/.test(name))
    .filter(({ value }) => String(value.value) === "true")
    .map(({ name }) => ` (${name})`)
    .join("");
}
