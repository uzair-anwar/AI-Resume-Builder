/** Map AI project paragraph into per-fact bullets for bullet-style templates. */
export function splitTailoredDescriptionIntoBullets(
  description: string,
  facts: { id: string; text: string }[],
): { text: string; sourceFactIds: string[] }[] {
  if (!facts.length) return [];

  const trimmed = description.trim();
  if (!trimmed) {
    return facts.map((f) => ({ text: f.text, sourceFactIds: [f.id] }));
  }

  let parts = trimmed
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) parts = [trimmed];

  if (parts.length === 1 && facts.length > 1) {
    const semi = trimmed
      .split(/\s*;\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (semi.length >= facts.length) parts = semi;
  }

  if (parts.length >= facts.length) {
    return facts.map((f, i) => ({
      text: parts[i]!,
      sourceFactIds: [f.id],
    }));
  }

  if (parts.length === 1) {
    return facts.map((f, i) => ({
      text: i === 0 ? trimmed : f.text,
      sourceFactIds: [f.id],
    }));
  }

  return facts.map((f, i) => ({
    text: parts[i] ?? parts[parts.length - 1]!,
    sourceFactIds: [f.id],
  }));
}
