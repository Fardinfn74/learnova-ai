/**
 * Lightweight, zero-dependency hybrid lexical retrieval (BM25-inspired TF scoring)
 * over chunked learner notes & curriculum snippets.
 * Ready to sit alongside Supabase pgvector embeddings (see 20261219000100 migration)
 * while still grounding Nova with real citations even with no external vector DB.
 */

export type KnowledgeChunk = {
  id: string;
  sourceTitle: string;
  text: string;
  subject?: string;
};

export type RankedChunk = KnowledgeChunk & {
  score: number;
  matchedTerms: string[];
};

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "can", "do", "for", "from", "how",
  "in", "is", "it", "me", "my", "of", "on", "or", "tell", "that", "the", "this", "to",
  "what", "when", "where", "which", "who", "why", "with", "you", "your",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

export function chunkText(sourceTitle: string, text: string, maxChars = 480, overlap = 80): KnowledgeChunk[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const chunks: KnowledgeChunk[] = [];
  let start = 0;
  let idx = 0;
  while (start < clean.length) {
    const end = Math.min(clean.length, start + maxChars);
    chunks.push({
      id: `${sourceTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${idx}`,
      sourceTitle,
      text: clean.slice(start, end).trim(),
    });
    if (end === clean.length) break;
    start = Math.max(start + 1, end - overlap);
    idx += 1;
  }
  return chunks;
}

export function retrieveRelevantChunks(
  query: string,
  corpus: KnowledgeChunk[],
  topK = 3,
): RankedChunk[] {
  const qTerms = Array.from(new Set(tokenize(query)));
  if (!qTerms.length || !corpus.length) return [];

  const N = corpus.length;
  const docTokens = corpus.map((c) => tokenize(`${c.sourceTitle} ${c.text}`));
  const df = new Map<string, number>();
  for (const tokens of docTokens) {
    const unique = new Set(tokens);
    for (const term of qTerms) {
      if (unique.has(term)) df.set(term, (df.get(term) ?? 0) + 1);
    }
  }

  const avgLen = docTokens.reduce((s, t) => s + t.length, 0) / Math.max(N, 1);
  const k1 = 1.2;
  const b = 0.75;

  const scored: RankedChunk[] = [];
  for (let i = 0; i < N; i++) {
    const tokens = docTokens[i];
    if (!tokens.length) continue;
    const tfMap = new Map<string, number>();
    for (const t of tokens) tfMap.set(t, (tfMap.get(t) ?? 0) + 1);

    let score = 0;
    const matchedTerms: string[] = [];
    for (const term of qTerms) {
      const tf = tfMap.get(term) ?? 0;
      if (!tf) continue;
      matchedTerms.push(term);
      const docFreq = df.get(term) ?? 0;
      const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
      const denom = tf + k1 * (1 - b + (b * tokens.length) / Math.max(avgLen, 1));
      score += idf * ((tf * (k1 + 1)) / denom);
    }
    if (score > 0) scored.push({ ...corpus[i], score: Math.round(score * 100) / 100, matchedTerms });
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, topK);
}

/** Curated baseline syllabus snippets so RAG citations work immediately out-of-the-box. */
export const CORE_CURRICULUM_CHUNKS: KnowledgeChunk[] = [
  {
    id: "nctb-newton-2",
    sourceTitle: "NCTB Physics — Laws of Motion",
    subject: "physics",
    text: "Newton's second law states that the rate of change of momentum of an object is proportional to the applied net force and occurs in the direction of the force: F = ma. Momentum p = mv is conserved in isolated collisions.",
  },
  {
    id: "nctb-ohm",
    sourceTitle: "NCTB Physics — Electricity",
    subject: "physics",
    text: "Ohm's Law relates voltage V, current I, and resistance R at constant temperature: V = I * R. In series circuits current is identical and resistances add (R = R1 + R2). In parallel circuits voltage is shared and 1/R = 1/R1 + 1/R2.",
  },
  {
    id: "nctb-photosynthesis",
    sourceTitle: "NCTB Biology — Photosynthesis",
    subject: "biology",
    text: "Photosynthesis converts carbon dioxide (CO2) and water (H2O) into glucose (C6H12O6) and oxygen (O2) using sunlight energy captured by chlorophyll inside chloroplasts.",
  },
  {
    id: "nctb-bangla-swarabarna",
    sourceTitle: "NCTB Bangla — ধ্বনি ও বর্ণমালা",
    subject: "bangla",
    text: "বাংলা বর্ণমালায় ১১টি স্বরবর্ণ (অ আ ই ঈ উ ঊ ঋ এ ঐ ও ঔ) এবং ৩৯টি ব্যঞ্জনবর্ণ রয়েছে। উচ্চারণের স্থান অনুযায়ী ধ্বনিকে কণ্ঠ্য, তালব্য, মূর্ধন্য, দন্ত্য ও ওষ্ঠ্য ভাগে ভাগ করা হয়।",
  },
  {
    id: "nctb-soroban",
    sourceTitle: "LEARNOVA Abacus — Soroban Fundamentals",
    subject: "mathematics",
    text: "On a Japanese Soroban abacus each rod has 1 upper heaven bead worth 5 and 4 lower earth beads worth 1 each. Beads count only when pushed toward the central beam. Complements of 5 and 10 unlock fast mental calculation (Anzan).",
  },
];
