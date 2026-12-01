import { parseRichText, type RichSpan } from "./rich-text";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Render stored markup as HTML for the visual editor. */
export function richMarkupToHtml(input: string): string {
  if (!input) return "";
  const lines = input.split("\n");
  return lines
    .map((line) => {
      if (!line) return "<br>";
      const spans = parseRichText(line);
      const inner = spans
        .map((s) => {
          let t = escapeHtml(s.text);
          if (s.bold) t = `<strong>${t}</strong>`;
          if (s.italic) t = `<em>${t}</em>`;
          if (s.small) t = `<span data-rich="small">${t}</span>`;
          return t;
        })
        .join("");
      return `<div>${inner || "<br>"}</div>`;
    })
    .join("");
}

type Flags = { bold: boolean; italic: boolean; small: boolean };

function mergeFlags(a: Flags, b: Partial<Flags>): Flags {
  return { bold: b.bold ?? a.bold, italic: b.italic ?? a.italic, small: b.small ?? a.small };
}

function wrapWithFlags(text: string, flags: Flags): string {
  if (!text) return "";
  let out = text;
  if (flags.small) out = `{{small}}${out}{{/small}}`;
  if (flags.italic) out = `*${out}*`;
  if (flags.bold) out = `**${out}**`;
  return out;
}

function inlineFromNode(node: Node, flags: Flags): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return wrapWithFlags(node.textContent ?? "", flags);
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  const el = node as HTMLElement;
  const tag = el.tagName;

  if (tag === "BR") return "\n";

  if (tag === "STRONG" || tag === "B") {
    return Array.from(el.childNodes)
      .map((c) => inlineFromNode(c, mergeFlags(flags, { bold: true })))
      .join("");
  }
  if (tag === "EM" || tag === "I") {
    return Array.from(el.childNodes)
      .map((c) => inlineFromNode(c, mergeFlags(flags, { italic: true })))
      .join("");
  }
  if (tag === "SPAN" && el.dataset.rich === "small") {
    return Array.from(el.childNodes)
      .map((c) => inlineFromNode(c, mergeFlags(flags, { small: true })))
      .join("");
  }
  if (tag === "UL") {
    const items = Array.from(el.children).filter((c): c is HTMLLIElement => c.tagName === "LI");
    return items.map((li) => `\n• ${inlineFromChildren(li, flags).trimStart()}`).join("");
  }
  if (tag === "OL") {
    const items = Array.from(el.children).filter((c): c is HTMLLIElement => c.tagName === "LI");
    return items
      .map((li, i) => `\n${i + 1}. ${inlineFromChildren(li, flags).trimStart()}`)
      .join("");
  }
  if (tag === "LI") {
    return inlineFromChildren(el, flags);
  }
  if (tag === "DIV" || tag === "P") {
    return inlineFromChildren(el, flags);
  }

  return Array.from(el.childNodes)
    .map((c) => inlineFromNode(c, flags))
    .join("");
}

function inlineFromChildren(el: HTMLElement, flags: Flags): string {
  return Array.from(el.childNodes)
    .map((c) => inlineFromNode(c, flags))
    .join("");
}

/** Serialize visual editor HTML back to stored markup. */
export function richHtmlToMarkup(root: HTMLElement): string {
  const lines: string[] = [];
  const blockChildren = Array.from(root.childNodes);

  if (blockChildren.length === 0) {
    return "";
  }

  const hasBlockDivs = blockChildren.some(
    (n) =>
      n.nodeType === Node.ELEMENT_NODE &&
      ["DIV", "P", "UL", "OL"].includes((n as HTMLElement).tagName),
  );

  if (!hasBlockDivs) {
    return inlineFromChildren(root as unknown as HTMLElement, {
      bold: false,
      italic: false,
      small: false,
    })
      .replace(/\n{3,}/g, "\n\n")
      .trimEnd();
  }

  for (const node of blockChildren) {
    if (node.nodeType === Node.TEXT_NODE) {
      const t = (node.textContent ?? "").trim();
      if (t) lines.push(wrapWithFlags(t, { bold: false, italic: false, small: false }));
      continue;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const el = node as HTMLElement;
    const tag = el.tagName;
    if (tag === "UL" || tag === "OL") {
      lines.push(inlineFromNode(el, { bold: false, italic: false, small: false }).trimStart());
      continue;
    }
    const line = inlineFromChildren(el, { bold: false, italic: false, small: false });
    lines.push(line);
  }

  return lines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trimEnd();
}

/** Plain length from markup (for line budgeting). */
export function richMarkupToPlainSpans(input: string): RichSpan[] {
  return parseRichText(input);
}
