import "server-only";

/**
 * Checks AI wording against what the candidate actually told us. The prompt already forbids new facts;
 * this check does not rely on the model following it.
 */
const norm = (s: string) => s.toLowerCase().normalize("NFKC").replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}%₹$+#.' ]+/gu, " ").replace(/\.(?=\s|$)/g, " ").replace(/\s+/g, " ").trim();
const tokens = (s: string) => norm(s).split(" ").filter(Boolean);

const NUMBER_WORDS = new Set("two three four five six seven eight nine ten eleven twelve fifteen twenty thirty forty fifty hundred hundreds thousand thousands lakh lakhs crore crores million millions billion double doubled doubling triple tripled tripling halved half dozen dozens".split(" "));

/** Words that claim a result, a rank or a prize. They may only appear if the candidate used them first. */
const CLAIMS = /^(?:award|awards|awarded|winner|won|certified|certification|patent|patented|promoted|promotion|led|lead|leading|headed|managed|managing|mentored|supervised|founded|revenue|profit|sales|ranked|topper|published|expert|senior|principal|architected|spearheaded|increased|increasing|boosted|boosting|reduced|reducing|cut|saved|saving|improved|improving|faster|grew|growing)$/;
const stem = (w: string) => w.replace(/(?:'s|ing|ed|es|s|e)$/, "");

/** Words that look like names or tools: a capital inside the sentence, all capitals, or mixed with digits and symbols. */
function nameLike(text: string): string[] {
  const out: string[] = [];
  for (const sentence of text.split(/(?<=[.!?:•\n])\s+/)) {
    sentence.split(/[\s,;()/"“”]+/).filter(Boolean).forEach((raw, i) => {
      const w = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}+#]+$/gu, "");
      if (!w) return;
      const inner = /\p{Lu}/u.test(w.slice(1)) || /[+#]$/.test(w) || (/\p{L}/u.test(w) && /\p{N}/u.test(w));
      if (inner || (i > 0 && /^\p{Lu}/u.test(w) && w !== "I")) out.push(w);
    });
  }
  return out;
}

export function findInventedFacts(proposed: string, facts: string[]): string[] {
  const source = facts.join(" \n ");
  const known = new Set(tokens(source));
  const stems = new Set([...known].map(stem));
  const bad = new Set<string>();

  for (const t of tokens(proposed)) {
    if (/\p{N}/u.test(t) && !known.has(t)) bad.add(t);
    if (NUMBER_WORDS.has(t) && !known.has(t)) bad.add(t);
    if (CLAIMS.test(t) && !stems.has(stem(t))) bad.add(t);
  }
  for (const w of nameLike(proposed)) {
    const parts = tokens(w);
    if (!parts.every((p) => known.has(p) || stems.has(stem(p)))) bad.add(w);
  }
  return [...bad];
}

/** True when a value copied by the parser really appears in the uploaded document. */
export function appearsIn(value: string, source: string): boolean {
  const v = norm(value).replace(/ /g, "");
  return v.length === 0 || norm(source).replace(/ /g, "").includes(v);
}
