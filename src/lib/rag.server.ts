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
  gradeBand?: string;
  language?: "en" | "bn" | "mixed";
  version?: string;
  attribution?: string;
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

function lightStemAscii(word: string): string {
  if (/^[a-z]{5,}s$/.test(word) && !/(ss|us|is)$/.test(word)) {
    return word.slice(0, -1);
  }
  return word;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w))
    .map(lightStemAscii);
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
    // For longer queries, require >=2 overlapping terms to avoid citing on a single generic word (e.g. "system").
    const minMatches = qTerms.length >= 4 ? 2 : 1;
    if (score > 0 && matchedTerms.length >= minMatches) {
      scored.push({ ...corpus[i], score: Math.round(score * 100) / 100, matchedTerms });
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, topK);
}

/**
 * Simple unweighted keyword-overlap baseline (no IDF weighting or length normalization)
 * used in automated eval tests to verify BM25 lexical RAG against a baseline (AIBC Section 5.1).
 */
export function naiveKeywordRetrieve(
  query: string,
  corpus: KnowledgeChunk[],
  topK = 3,
): RankedChunk[] {
  const qTerms = Array.from(new Set(tokenize(query)));
  if (!qTerms.length || !corpus.length) return [];

  const scored: RankedChunk[] = [];
  for (const chunk of corpus) {
    const docSet = new Set(tokenize(`${chunk.sourceTitle} ${chunk.text}`));
    const matchedTerms = qTerms.filter((t) => docSet.has(t));
    if (matchedTerms.length > 0) {
      scored.push({ ...chunk, score: matchedTerms.length, matchedTerms });
    }
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, topK);
}

/** Curated baseline syllabus snippets so RAG citations work immediately out-of-the-box. */
export const CORE_CURRICULUM_CHUNKS: KnowledgeChunk[] = [
  {
    id: "nctb-newton-2",
    sourceTitle: "NCTB Physics — Laws of Motion",
    subject: "physics",
    gradeBand: "9-10",
    text: "Newton's second law states that the rate of change of momentum of an object is proportional to the applied net force and occurs in the direction of the force: F = ma. Momentum p = mv is conserved in isolated collisions.",
  },
  {
    id: "nctb-ohm",
    sourceTitle: "NCTB Physics — Electricity",
    subject: "physics",
    gradeBand: "9-10",
    text: "Ohm's Law relates voltage V, current I, and resistance R at constant temperature: V = I * R. In series circuits current is identical and resistances add (R = R1 + R2). In parallel circuits voltage is shared and 1/R = 1/R1 + 1/R2.",
  },
  {
    id: "nctb-photosynthesis",
    sourceTitle: "NCTB Biology — Photosynthesis",
    subject: "biology",
    gradeBand: "9-10",
    text: "Photosynthesis converts carbon dioxide (CO2) and water (H2O) into glucose (C6H12O6) and oxygen (O2) using sunlight energy captured by chlorophyll inside chloroplasts.",
  },
  {
    id: "nctb-chemistry-ph",
    sourceTitle: "NCTB Chemistry — Acids, Bases & pH Scale",
    subject: "chemistry",
    gradeBand: "9-10",
    text: "The pH scale ranges from 0 to 14 at 25°C. Solutions with pH < 7 are acidic (higher H+ ion concentration), pH = 7 is neutral pure water, and pH > 7 is basic/alkaline (higher OH- concentration). Neutralization forms salt and water: Acid + Base -> Salt + H2O.",
  },
  {
    id: "nctb-math-quadratic",
    sourceTitle: "NCTB Math — Quadratic Equations & Pythagoras",
    subject: "mathematics",
    gradeBand: "9-10",
    text: "A quadratic equation ax^2 + bx + c = 0 (a != 0) is solved by the quadratic formula x = (-b +- sqrt(b^2 - 4ac)) / (2a). The discriminant D = b^2 - 4ac determines real roots. For right triangles, the Pythagorean theorem gives a^2 + b^2 = c^2.",
  },
  {
    id: "nctb-bangla-swarabarna",
    sourceTitle: "NCTB Bangla — ধ্বনি ও বর্ণমালা",
    subject: "bangla",
    gradeBand: "1-8",
    text: "বাংলা বর্ণমালায় ১১টি স্বরবর্ণ (অ আ ই ঈ উ ঊ ঋ এ ঐ ও ঔ) এবং ৩৯টি ব্যঞ্জনবর্ণ রয়েছে। উচ্চারণের স্থান অনুযায়ী ধ্বনিকে কণ্ঠ্য, তালব্য, মূর্ধন্য, দন্ত্য ও ওষ্ঠ্য ভাগে ভাগ করা হয়।",
  },
  {
    id: "nctb-bangla-karok",
    sourceTitle: "NCTB Bangla Grammar — কারক ও বিভক্তি",
    subject: "bangla",
    gradeBand: "9-10",
    text: "বাক্যের ক্রিয়াপদের সঙ্গে বিশেষ্য বা সর্বনাম পদের সম্পর্ককে কারক বলে। বাংলা ব্যাকরণে কারক ছয় প্রকার: কর্তৃ, কর্ম, করণ, সম্প্রদান, অপাদান ও অধিকরণ কারক।",
  },
  {
    id: "nctb-english-tenses",
    sourceTitle: "NCTB English — Core Verb Tenses",
    subject: "english",
    gradeBand: "6-10",
    text: "Simple present describes habits and general truths (subject + base verb; add -s/-es for he/she/it). Present continuous describes actions happening now (am/is/are + verb-ing). Simple past describes completed past actions.",
  },
  {
    id: "nctb-ict-c-loops",
    sourceTitle: "NCTB ICT — C Programming Loops & Complexity",
    subject: "computer_science",
    gradeBand: "9-12",
    text: "In C programming, for loops suit counted iteration, while loops check conditions before entering, and do-while runs at least once. Always initialize loop counters and ensure termination conditions prevent infinite loops. Single linear loops run in O(n) time.",
  },
  {
    id: "learnova-phonics-cvc",
    sourceTitle: "LEARNOVA Early Learning — Phonics CVC Blending",
    subject: "phonics",
    gradeBand: "pre-primary",
    text: "Early readers blend consonant-vowel-consonant (CVC) words like c-a-t (cat), s-u-n (sun), and p-e-n (pen) by saying each phoneme aloud first, then smoothing the sounds together from left to right.",
  },
  {
    id: "learnova-soroban",
    sourceTitle: "LEARNOVA Abacus — Soroban Fundamentals",
    subject: "mathematics",
    gradeBand: "1-8",
    language: "en",
    version: "v1.2",
    attribution: "Original LEARNOVA pedagogical summary",
    text: "On a Japanese Soroban abacus each rod has 1 upper heaven bead worth 5 and 4 lower earth beads worth 1 each. Beads count only when pushed toward the central beam. Complements of 5 and 10 unlock fast mental calculation (Anzan).",
  },
  {
    id: "nctb-physics-kinematics",
    sourceTitle: "NCTB Physics — Uniform Acceleration Kinematics",
    subject: "physics",
    gradeBand: "9-10",
    language: "en",
    version: "v1.2",
    attribution: "Original summary aligned to NCTB SSC Physics syllabus topics",
    text: "For constant acceleration a, initial velocity u, final velocity v, displacement s, and time t: v = u + at, s = ut + 0.5at^2, and v^2 = u^2 + 2as. Always match SI units (meters, seconds, m/s^2) before substituting.",
  },
  {
    id: "nctb-biology-cell",
    sourceTitle: "NCTB Biology — Cell Structure & Organelles",
    subject: "biology",
    gradeBand: "9-10",
    language: "en",
    version: "v1.2",
    attribution: "Original summary aligned to NCTB SSC Biology syllabus topics",
    text: "The nucleus stores genetic instructions (DNA), mitochondria release cellular energy (ATP) via respiration, and ribosomes assemble proteins. Plant cells add a rigid cellulose cell wall and chloroplasts outside the plasma membrane.",
  },
  {
    id: "nctb-chemistry-periodic",
    sourceTitle: "NCTB Chemistry — Periodic Table & Valence",
    subject: "chemistry",
    gradeBand: "9-10",
    language: "en",
    version: "v1.2",
    attribution: "Original summary aligned to NCTB SSC Chemistry syllabus topics",
    text: "Elements are arranged by increasing atomic number (protons). Horizontal periods indicate electron shells; vertical groups share outer-shell valence electrons and similar reactivity, such as Group 1 alkali metals and Group 17 halogens.",
  },
  {
    id: "nctb-math-fractions",
    sourceTitle: "NCTB Math — Fractions, Ratios & Percentages",
    subject: "mathematics",
    gradeBand: "5-8",
    language: "en",
    version: "v1.2",
    attribution: "Original summary aligned to NCTB primary/junior math topics",
    text: "To add fractions convert to a common denominator first. A percentage means parts per 100 (e.g. 25% = 25/100 = 1/4 = 0.25). Ratios compare quantities with the same unit and simplify by dividing both sides by their GCD.",
  },
  {
    id: "nctb-bangla-sandhi",
    sourceTitle: "NCTB Bangla Grammar — সন্ধি (Sandhi)",
    subject: "bangla",
    gradeBand: "6-10",
    language: "bn",
    version: "v1.2",
    attribution: "Original summary aligned to NCTB Bangla grammar syllabus topics",
    text: "পাশাপাশি অবস্থিত দুটি ধ্বনির মিলনকে সন্ধি বলে। বাংলা সন্ধি মূলত স্বরসন্ধি ও ব্যঞ্জনসন্ধি—যেমন বিদ্যা + আলয় = বিদ্যালয় এবং সম + বাদ = সংবাদ।",
  },
  {
    id: "nctb-banglish-fractions",
    sourceTitle: "LEARNOVA Banglish Bridge — Vognangsho & Satkora",
    subject: "mathematics",
    gradeBand: "5-8",
    language: "mixed",
    version: "v1.2",
    attribution: "Original bilingual LEARNOVA bridge note for Banglish queries",
    text: "Vognangsho (ভগ্নাংশ/fractions) jog korte hole prothom-e loth/hor soman korte hoy (common denominator). Satkora (শতকরা/percentage) mane proti 100-te koto — jemon 50% = 1/2. Onupat (অনুপাত/ratio) duto eki unit er tulona.",
  },
  {
    id: "nctb-ict-binary",
    sourceTitle: "NCTB ICT — Number Systems & Logic Gates",
    subject: "computer_science",
    gradeBand: "9-12",
    language: "en",
    version: "v1.2",
    attribution: "Original summary aligned to NCTB HSC ICT syllabus topics",
    text: "Binary uses base 2 (digits 0 and 1). Convert decimal to binary by repeated division by 2 and reading remainders bottom-to-top. Basic logic gates are AND (output 1 only if all inputs 1), OR (1 if any input 1), and NOT (inverts input).",
  },
];
