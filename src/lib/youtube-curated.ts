/**
 * Verified educational YouTube catalog + strict educational-only filter rules.
 * Every videoId below was checked directly against YouTube oEmbed (HTTP 200).
 * Embeds use privacy-enhanced youtube-nocookie.com with rel=0 to reduce algorithmic distractions.
 */

export interface EducationalVideo {
  id: string;
  youtubeId: string;
  title: string;
  description: string;
  subject: string;
  grade_band: "early_years" | "primary" | "secondary" | "higher_secondary" | "university" | "adult";
  language: "bangla" | "english" | "mixed";
  duration_seconds: number;
  view_count: number;
  thumbnail_url: string;
  video_url: string;
  source: "youtube_curated" | "youtube_api" | "learnova_verified";
  education_score: number;
  trusted_channel: boolean;
  creator: {
    display_name: string;
    bio: string;
  };
  concepts: string[];
}

export const TRUSTED_EDU_CHANNELS = [
  "3blue1brown",
  "khan academy",
  "khan academy kids",
  "crashcourse",
  "crash course",
  "freecodecamp.org",
  "freecodecamp",
  "mit opencourseware",
  "stanford",
  "harvard",
  "cs50",
  "ted-ed",
  "ted",
  "the organic chemistry tutor",
  "bozeman science",
  "amoeba sisters",
  "numberphile",
  "computerphile",
  "veritasium",
  "kurzgesagt",
  "minutephysics",
  "domain of science",
  "nucleus medical media",
  "programming with mosh",
  "traversy media",
  "statquest",
  "professor dave explains",
  "10 minute school",
  "onnorokom pathshala",
  "shikho",
  "bbc",
  "kidstv123",
  "the singing walrus",
  "jack hartmann kids music channel",
  "numberblocks",
];

// Note: \b only understands ASCII letters, so Bangla terms are listed outside the \b(...) groups.
const UNSAFE_RE =
  /\b(nsfw|porn\w*|xxx|nudes?|erotic|onlyfans|lewd|hentai|sex (?:video|tape|scene)s?|casino|gambling|betting)\b|18\+|পর্ন|চটি|নগ্ন|সেক্স/i;

/** Entertainment markers, checked on the title and channel name. */
const ENTERTAINMENT_RE =
  /\b(funny|fails?|prank\w*|gone wrong|cringe|memes?|skibidi|sigma male|gyatt|rizz|brain ?rot|tiktok|roast|gossip|mukbang|unboxing|haul|room tour|vlogs?|reaction|gameplay|gaming|let'?s play|asmr|giveaway|comedy|music video|official (?:video|audio)|full song|lyrics|trailer|full movie|web series|try not to laugh)\b|#shorts|মজার|হাসির|ফানি|ট্রল|প্র্যাঙ্ক|রোস্ট|ভাইরাল|ভ্লগ/i;

const POSITIVE_EDU_RE =
  /\b(tutorial|lessons?|lecture|course|class|chapter|learn\w*|explain\w*|explanation|intro(?:duction)?|basics|fundamentals|essence|guide|how to|what is|math\w*|calculus|algebra|linear|vectors?|geometry|arithmetic|equations?|theorem|physics|motion|gravity|chemistry|biology|cell|photosynthesis|science|history|economics|geography|grammar|vocabulary|english|programming|coding|python|sql|algorithms?|data structures?|neural network|phonics|alphabet|counting|numbers|exam|ssc|hsc)\b|ক্লাস|পাঠ|লেকচার|অধ্যায়|শিখ|ব্যাখ্যা|সমাধান|গণিত|বিজ্ঞান|পদার্থ|রসায়ন|জীব|ব্যাকরণ|এসএসসি|এইচএসসি|প্রোগ্রামিং/gi;

export function buildEduEmbedUrl(youtubeId: string): string {
  const safeId = youtubeId.replace(/[^A-Za-z0-9_-]/g, "");
  return `https://www.youtube-nocookie.com/embed/${safeId}?rel=0&modestbranding=1&iv_load_policy=3`;
}

export function buildYouTubeThumb(youtubeId: string): string {
  const safeId = youtubeId.replace(/[^A-Za-z0-9_-]/g, "");
  return `https://i.ytimg.com/vi/${safeId}/hqdefault.jpg`;
}

const normalizeChannel = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, "");
const TRUSTED_SET = new Set(TRUSTED_EDU_CHANNELS.map(normalizeChannel));

/** Exact name match. A substring match trusted any channel containing "ted", e.g. "Unlimited Pranks". */
export function isTrustedChannel(channelName: string): boolean {
  return TRUSTED_SET.has(normalizeChannel(channelName));
}

export type EduCheckResult = {
  allowed: boolean;
  score: number;
  reason: string;
  trusted: boolean;
};

/**
 * Deterministic student-safety check used on search queries, YouTube API results,
 * and curated videos so cringe, NSFW, pranks, Shorts, and entertainment never appear.
 */
export function evaluateEducationalContent(input: {
  title: string;
  description?: string;
  channelTitle?: string;
  categoryId?: string;
  durationSeconds?: number;
}): EduCheckResult {
  const title = input.title || "";
  const description = (input.description || "").slice(0, 600);
  const channelTitle = input.channelTitle || "";
  const reject = (reason: string, score = 10): EduCheckResult => ({ allowed: false, score, trusted: false, reason });

  // Default-deny: a video has to prove it is a lesson.
  if (UNSAFE_RE.test(`${title} ${description} ${channelTitle}`)) return reject("Unsafe content is never shown on LearnTube.", 0);
  const fun = `${title} ${channelTitle}`.match(ENTERTAINMENT_RE)?.[0];
  if (fun) return reject(`Entertainment marker ("${fun}"). LearnTube shows study content only.`);
  const seconds = input.durationSeconds;
  if (typeof seconds === "number" && seconds > 0 && seconds < 120) return reject("Under 2 minutes (Shorts and reels are excluded).", 20);

  const trusted = isTrustedChannel(channelTitle);
  const category = input.categoryId;
  if (category && category !== "27" && category !== "28" && !trusted) return reject("YouTube category is not Education or Science.", 30);

  const hits = new Set((`${title} ${description}`.match(POSITIVE_EDU_RE) ?? []).map((h) => h.toLowerCase())).size;
  if (!hits && !trusted) return reject("No educational signal in the title or description.", 35);

  const score = Math.min(99, 45 + (trusted ? 30 : 0) + (category === "27" ? 15 : 0) + Math.min(15, hits * 5));
  return {
    allowed: true,
    score,
    trusted,
    reason: trusted ? `Known education channel (${channelTitle}); passed the keyword and length checks.` : "Passed the category, keyword and length checks.",
  };
}

export function isQueryBlocked(query: string): { blocked: boolean; reason?: string } {
  const m = query.match(UNSAFE_RE) ?? query.match(ENTERTAINMENT_RE);
  return m ? { blocked: true, reason: `"${m[0]}" is not a study topic.` } : { blocked: false };
}

function makeVideo(
  youtubeId: string,
  meta: Omit<EducationalVideo, "id" | "youtubeId" | "thumbnail_url" | "video_url" | "source" | "trusted_channel" | "education_score"> & {
    education_score?: number;
  },
): EducationalVideo {
  return {
    id: `yt-${youtubeId}`,
    youtubeId,
    ...meta,
    thumbnail_url: buildYouTubeThumb(youtubeId),
    video_url: buildEduEmbedUrl(youtubeId),
    source: "youtube_curated",
    trusted_channel: true,
    education_score: meta.education_score ?? 96,
  };
}

export const CURATED_YOUTUBE_VIDEOS: EducationalVideo[] = [
  makeVideo("aircAruvnKk", {
    title: "But what is a neural network? | Deep learning chapter 1",
    description: "Visual intuition for neurons, layers, weights, biases, and handwritten digit recognition by Grant Sanderson (3Blue1Brown).",
    subject: "ict_programming",
    grade_band: "university",
    language: "english",
    duration_seconds: 1153,
    view_count: 19000000,
    education_score: 99,
    creator: { display_name: "3Blue1Brown", bio: "Visual mathematics and computer science explanations by Grant Sanderson." },
    concepts: ["Weighted sums and activations", "Hidden layer abstraction", "Digit recognition intuition"],
  }),
  makeVideo("WUvTyaaNkzM", {
    title: "The essence of calculus",
    description: "Discover derivatives and integrals geometrically by slicing a circle into rings and connecting slope to area.",
    subject: "mathematics",
    grade_band: "higher_secondary",
    language: "english",
    duration_seconds: 1024,
    view_count: 10500000,
    education_score: 99,
    creator: { display_name: "3Blue1Brown", bio: "Visual mathematics and computer science explanations by Grant Sanderson." },
    concepts: ["Area under curves", "Instantaneous rate of change", "Fundamental theorem of calculus"],
  }),
  makeVideo("fNk_zzaMoSs", {
    title: "Vectors | Chapter 1, Essence of linear algebra",
    description: "Compare physics, computer science, and mathematics viewpoints on vectors, addition, and scalar multiplication.",
    subject: "mathematics",
    grade_band: "higher_secondary",
    language: "english",
    duration_seconds: 591,
    view_count: 8200000,
    education_score: 98,
    creator: { display_name: "3Blue1Brown", bio: "Visual mathematics and computer science explanations by Grant Sanderson." },
    concepts: ["Vector addition geometrically", "Scalar scaling", "Coordinate representation"],
  }),
  makeVideo("ZM8ECpBuQYE", {
    title: "Motion in a Straight Line: Crash Course Physics #1",
    description: "Kinematics foundations: position, velocity, acceleration, and the four core equations of motion.",
    subject: "physics",
    grade_band: "secondary",
    language: "english",
    duration_seconds: 640,
    view_count: 3400000,
    education_score: 97,
    creator: { display_name: "CrashCourse", bio: "Fast-paced curriculum-aligned academic lessons across STEM and humanities." },
    concepts: ["Velocity vs acceleration", "Kinematic equations", "Graphing motion"],
  }),
  makeVideo("E43-CfukEgs", {
    title: "Brian Cox visits the world's biggest vacuum | Human Universe - BBC",
    description: "Real experiment dropping a bowling ball and feathers in NASA's vacuum chamber to prove Galileo's free-fall law.",
    subject: "physics",
    grade_band: "secondary",
    language: "english",
    duration_seconds: 281,
    view_count: 25000000,
    education_score: 96,
    creator: { display_name: "BBC", bio: "Educational science demonstrations and documentary excerpts." },
    concepts: ["Equivalence principle", "Air resistance vs gravity", "Experimental verification"],
  }),
  makeVideo("FSyAehMdpyI", {
    title: "The Nucleus: Crash Course Chemistry #1",
    description: "Atoms, protons, neutrons, isotopes, and the atomic mass foundations needed for secondary chemistry.",
    subject: "chemistry",
    grade_band: "secondary",
    language: "english",
    duration_seconds: 612,
    view_count: 5100000,
    education_score: 96,
    creator: { display_name: "CrashCourse", bio: "Fast-paced curriculum-aligned academic lessons across STEM and humanities." },
    concepts: ["Protons, neutrons & electrons", "Atomic number vs mass number", "Isotopes"],
  }),
  makeVideo("bka20Q9TN6M", {
    title: "Intro to Chemistry, Basic Concepts - Periodic Table, Elements, Metric System",
    description: "Worked step-by-step introduction to elements, compounds, mixtures, and SI unit conversions.",
    subject: "chemistry",
    grade_band: "higher_secondary",
    language: "english",
    duration_seconds: 2680,
    view_count: 3900000,
    education_score: 97,
    creator: { display_name: "The Organic Chemistry Tutor", bio: "Problem-solving tutorials for math, physics, and chemistry exams." },
    concepts: ["Periodic table groups", "Metric unit conversion", "Homogeneous vs heterogeneous mixtures"],
  }),
  makeVideo("URUJD5NEXC8", {
    title: "Biology: Cell Structure | Nucleus Medical Media",
    description: "3D animated tour inside eukaryotic and prokaryotic cells covering nucleus, mitochondria, Golgi, and membranes.",
    subject: "biology",
    grade_band: "secondary",
    language: "english",
    duration_seconds: 441,
    view_count: 22000000,
    education_score: 98,
    creator: { display_name: "Nucleus Medical Media", bio: "Scientifically verified 3D biology and medical animations." },
    concepts: ["Prokaryote vs eukaryote", "Organelle functions", "Cell membrane transport"],
  }),
  makeVideo("sQK3Yr4Sc_k", {
    title: "Photosynthesis: Crash Course Biology #8",
    description: "Light reactions, chlorophyll, ATP, NADPH, and the Calvin Cycle explained clearly.",
    subject: "biology",
    grade_band: "secondary",
    language: "english",
    duration_seconds: 794,
    view_count: 6800000,
    education_score: 97,
    creator: { display_name: "CrashCourse", bio: "Fast-paced curriculum-aligned academic lessons across STEM and humanities." },
    concepts: ["Chloroplasts & chlorophyll", "Light-dependent reactions", "Calvin cycle"],
  }),
  makeVideo("kqtD5dpn9C8", {
    title: "Python for Beginners - Learn Coding with Python in 1 Hour",
    description: "Hands-on fundamentals: variables, type conversion, conditionals, loops, lists, and tuples.",
    subject: "ict_programming",
    grade_band: "secondary",
    language: "english",
    duration_seconds: 3606,
    view_count: 21000000,
    education_score: 97,
    creator: { display_name: "Programming with Mosh", bio: "Structured software engineering lessons for beginners." },
    concepts: ["Variables & data types", "If/else & loops", "Lists and tuples"],
  }),
  makeVideo("8hly31xKli0", {
    title: "Algorithms and Data Structures Tutorial - Full Course for Beginners",
    description: "Linear search, binary search, Big-O notation, linked lists, merge sort, and recursion.",
    subject: "ict_programming",
    grade_band: "university",
    language: "english",
    duration_seconds: 19380,
    view_count: 5400000,
    education_score: 99,
    creator: { display_name: "freeCodeCamp.org", bio: "Non-profit open-source programming education platform." },
    concepts: ["Big-O time complexity", "Binary search", "Merge sort & recursion"],
  }),
  makeVideo("KJgsSFOSQv0", {
    title: "C Programming Tutorial for Beginners",
    description: "Great companion to LEARNOVA Code Lab: printf, pointers, loops, arrays, structs, and functions in C.",
    subject: "ict_programming",
    grade_band: "higher_secondary",
    language: "english",
    duration_seconds: 13560,
    view_count: 14500000,
    education_score: 98,
    creator: { display_name: "freeCodeCamp.org", bio: "Non-profit open-source programming education platform." },
    concepts: ["Pointers & memory", "Arrays & loops", "Writing functions in C"],
  }),
  makeVideo("HXV3zeQKqGY", {
    title: "SQL Tutorial - Full Database Course for Beginners",
    description: "Relational database modeling, SELECT queries, JOINs, indexes, and schema design from scratch.",
    subject: "ict_programming",
    grade_band: "university",
    language: "english",
    duration_seconds: 15600,
    view_count: 13200000,
    education_score: 98,
    creator: { display_name: "freeCodeCamp.org", bio: "Non-profit open-source programming education platform." },
    concepts: ["Primary & foreign keys", "SQL JOINs", "Schema normalization"],
  }),
  makeVideo("Yocja_N5s1I", {
    title: "The Agricultural Revolution: Crash Course World History #1",
    description: "How early humans moved from foraging to farming and built the first complex societies.",
    subject: "social_science",
    grade_band: "secondary",
    language: "english",
    duration_seconds: 670,
    view_count: 14800000,
    education_score: 96,
    creator: { display_name: "CrashCourse", bio: "Fast-paced curriculum-aligned academic lessons across STEM and humanities." },
    concepts: ["Foraging vs agriculture", "Early civilizations", "Historical cause & effect"],
  }),
  makeVideo("3ez10ADR_gM", {
    title: "Intro to Economics: Crash Course Econ #1",
    description: "Scarcity, opportunity cost, incentives, and macro vs micro economics for students.",
    subject: "social_science",
    grade_band: "higher_secondary",
    language: "english",
    duration_seconds: 729,
    view_count: 5800000,
    education_score: 96,
    creator: { display_name: "CrashCourse", bio: "Fast-paced curriculum-aligned academic lessons across STEM and humanities." },
    concepts: ["Scarcity & choice", "Opportunity cost", "Economic incentives"],
  }),
  makeVideo("BELlZKpi1Zs", {
    title: "Phonics Song 2 — Letter Sounds A to Z",
    description: "Calm, clear early-childhood phonics song pairing every English letter A–Z with its spoken sound and example word.",
    subject: "early_learning",
    grade_band: "early_years",
    language: "english",
    duration_seconds: 214,
    view_count: 120000000,
    education_score: 95,
    creator: { display_name: "KidsTV123", bio: "Gentle educational phonics and early literacy videos for young learners." },
    concepts: ["A–Z letter recognition", "Initial letter sounds", "Vocabulary pairing"],
  }),
  makeVideo("D0Ajq682yrA", {
    title: "Number Song 1–20 for Children | Counting Numbers",
    description: "Visual counting progression from 1 to 20 with clear pronunciation and slow pace for toddlers and primary learners.",
    subject: "early_learning",
    grade_band: "early_years",
    language: "english",
    duration_seconds: 158,
    view_count: 85000000,
    education_score: 95,
    creator: { display_name: "The Singing Walrus", bio: "Early-years counting and literacy videos for kids." },
    concepts: ["Counting 1 to 20", "Number sequencing", "Auditory repetition"],
  }),
  makeVideo("hJP5GqnTrNo", {
    title: "How AI Could Save (Not Destroy) Education | Sal Khan | TED",
    description: "Why adaptive 1-on-1 AI tutoring addresses Bloom's 2-Sigma problem while keeping students guided by Socratic questioning.",
    subject: "career_skills",
    grade_band: "adult",
    language: "english",
    duration_seconds: 944,
    view_count: 4200000,
    education_score: 97,
    creator: { display_name: "TED", bio: "Curated educational talks from educators and researchers worldwide." },
    concepts: ["Socratic AI tutoring", "Bloom's 2-Sigma challenge", "Responsible AI in classrooms"],
  }),
  makeVideo("g78utcLQrJ4", {
    title: "Photosynthesis — Bozeman Science",
    description: "Clear classroom whiteboard walkthrough of chloroplast structure, photosystems, and ATP synthesis.",
    subject: "biology",
    grade_band: "higher_secondary",
    language: "english",
    duration_seconds: 746,
    view_count: 2300000,
    education_score: 97,
    creator: { display_name: "Bozeman Science", bio: "High-school AP biology and science lessons by Paul Andersen." },
    concepts: ["Photosystems I & II", "Electron transport chain", "Carbon fixation"],
  }),
  makeVideo("Kp2bYWRQylk", {
    title: "How to Read Math — Domain of Science",
    description: "Demystifies math symbols, Greek letters, summation, integrals, and logic notation for curious learners.",
    subject: "mathematics",
    grade_band: "primary",
    language: "english",
    duration_seconds: 632,
    view_count: 3700000,
    education_score: 96,
    creator: { display_name: "Domain of Science", bio: "Visual maps and intuition guides across mathematics and physics." },
    concepts: ["Mathematical notation", "Greek symbols in STEM", "Reading formulas confidently"],
  }),
];
