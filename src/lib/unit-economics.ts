/**
 * Deterministic unit-economics and USD 100M annual revenue feasibility model.
 * Implements the exact formulas from AIBC 2026 Master Framework Section 14.3.
 *
 * Honesty notice: Learnova is currently pre-revenue / pre-pilot. All scenarios
 * below are explicitly labeled MODEL_ESTIMATE / ASSUMPTION — never verified
 * sales, revenue, LOIs, or demand proof.
 */

export const TARGET_ANNUAL_REVENUE_USD = 100_000_000;
export const USD_TO_BDT_RATE = 100;

export const PLAN_PRICING = {
  starter: { name: "Starter Learner", monthlyUsd: 0, annualUsd: 0, monthlyBdt: 0, annualBdt: 0 },
  plus: { name: "Plus learner", monthlyUsd: 12, annualUsd: 108, monthlyBdt: 1200, annualBdt: 10800 },
  pro: { name: "Pro learner", monthlyUsd: 20, annualUsd: 180, monthlyBdt: 2000, annualBdt: 18000 },
  school: { name: "School & Partner", custom: true as const },
} as const;

export type EvidenceTag = "MODEL_ESTIMATE" | "ASSUMPTION" | "NOT_ESTABLISHED";
export type FeasibilityStatus = "SUPPORTED" | "CONDITIONAL" | "NOT_ESTABLISHED" | "CONTRADICTED";

export function annualRevenueFromCustomers(averagePayingCustomers: number, annualRevenuePerCustomerUsd: number): number {
  if (!Number.isFinite(averagePayingCustomers) || !Number.isFinite(annualRevenuePerCustomerUsd)) return 0;
  if (averagePayingCustomers <= 0 || annualRevenuePerCustomerUsd <= 0) return 0;
  return averagePayingCustomers * annualRevenuePerCustomerUsd;
}

export function requiredCustomersForTarget(
  annualRevenuePerCustomerUsd: number,
  targetUsd = TARGET_ANNUAL_REVENUE_USD,
): number | null {
  if (!Number.isFinite(annualRevenuePerCustomerUsd) || annualRevenuePerCustomerUsd <= 0) return null;
  if (!Number.isFinite(targetUsd) || targetUsd <= 0) return null;
  return Math.ceil(targetUsd / annualRevenuePerCustomerUsd);
}

export function grossMargin(revenueUsd: number, costOfRevenueUsd: number): number | null {
  if (!Number.isFinite(revenueUsd) || revenueUsd <= 0) return null;
  if (!Number.isFinite(costOfRevenueUsd) || costOfRevenueUsd < 0) return null;
  return Math.round(((revenueUsd - costOfRevenueUsd) / revenueUsd) * 10000) / 10000;
}

export function calculateCac(acquisitionExpenditureUsd: number, newCustomers: number): number | null {
  if (!Number.isFinite(acquisitionExpenditureUsd) || acquisitionExpenditureUsd < 0) return null;
  if (!Number.isFinite(newCustomers) || newCustomers <= 0) return null;
  return Math.round((acquisitionSpendSafe(acquisitionExpenditureUsd) / newCustomers) * 100) / 100;
}

function acquisitionSpendSafe(n: number): number {
  return Math.max(0, n);
}

export function cacPaybackMonths(cacUsd: number, monthlyGrossProfitPerCustomerUsd: number): number | null {
  if (!Number.isFinite(cacUsd) || cacUsd < 0) return null;
  if (!Number.isFinite(monthlyGrossProfitPerCustomerUsd) || monthlyGrossProfitPerCustomerUsd <= 0) return null;
  return Math.round((cacUsd / monthlyGrossProfitPerCustomerUsd) * 10) / 10;
}

export type ScenarioInput = {
  id: "conservative" | "base" | "upside";
  label: string;
  plusAnnualCustomers: number;
  proAnnualCustomers: number;
  schoolAccounts: number;
  /** Hypothetical average annual contract value (Custom tier; ASSUMPTION). */
  assumedSchoolArpcUsd: number;
  /** Direct monthly cost-to-serve per paid B2C learner (AI inference, DB/hosting, payment fees, support). */
  directCostPerB2cMonthlyUsd: number;
  /** Direct monthly cost-to-serve per school account. */
  directCostPerSchoolMonthlyUsd: number;
  /** Blended customer acquisition cost estimate. */
  assumedCacUsd: number;
};

export type ScenarioResult = ScenarioInput & {
  annualRevenueUsd: number;
  annualCostOfRevenueUsd: number;
  grossMarginPct: number | null;
  totalPayingAccounts: number;
  blendedArpcUsd: number | null;
  requiredCustomersAtBlendedArpc: number | null;
  cacPaybackMonths: number | null;
  tag: EvidenceTag;
};

export function evaluateScenario(input: ScenarioInput): ScenarioResult {
  const plusRev = annualRevenueFromCustomers(input.plusAnnualCustomers, PLAN_PRICING.plus.annualUsd);
  const proRev = annualRevenueFromCustomers(input.proAnnualCustomers, PLAN_PRICING.pro.annualUsd);
  const schoolRev = annualRevenueFromCustomers(input.schoolAccounts, input.assumedSchoolArpcUsd);
  const annualRevenueUsd = plusRev + proRev + schoolRev;

  const b2cCount = Math.max(0, input.plusAnnualCustomers) + Math.max(0, input.proAnnualCustomers);
  const schoolCount = Math.max(0, input.schoolAccounts);
  const totalPayingAccounts = b2cCount + schoolCount;

  const annualCostOfRevenueUsd =
    b2cCount * Math.max(0, input.directCostPerB2cMonthlyUsd) * 12 +
    schoolCount * Math.max(0, input.directCostPerSchoolMonthlyUsd) * 12;

  const gm = grossMargin(annualRevenueUsd, annualCostOfRevenueUsd);
  const blendedArpcUsd = totalPayingAccounts > 0 ? Math.round((annualRevenueUsd / totalPayingAccounts) * 100) / 100 : null;
  const requiredAtBlend = blendedArpcUsd != null ? requiredCustomersForTarget(blendedArpcUsd) : null;
  const monthlyGrossProfitPerAccount =
    totalPayingAccounts > 0 ? (annualRevenueUsd - annualCostOfRevenueUsd) / totalPayingAccounts / 12 : 0;

  return {
    ...input,
    annualRevenueUsd,
    annualCostOfRevenueUsd,
    grossMarginPct: gm != null ? Math.round(gm * 1000) / 10 : null,
    totalPayingAccounts,
    blendedArpcUsd,
    requiredCustomersAtBlendedArpc: requiredAtBlend,
    cacPaybackMonths: cacPaybackMonths(input.assumedCacUsd, monthlyGrossProfitPerAccount),
    tag: "MODEL_ESTIMATE",
  };
}

export function buildLearnovaFeasibilityReport() {
  const tiers = [
    {
      name: "Plus learner (monthly billing)",
      arpcUsd: PLAN_PRICING.plus.monthlyUsd * 12,
      requiredFor100M: requiredCustomersForTarget(PLAN_PRICING.plus.monthlyUsd * 12),
      tag: "MODEL_ESTIMATE" as EvidenceTag,
    },
    {
      name: "Plus learner (annual billing)",
      arpcUsd: PLAN_PRICING.plus.annualUsd,
      requiredFor100M: requiredCustomersForTarget(PLAN_PRICING.plus.annualUsd),
      tag: "MODEL_ESTIMATE" as EvidenceTag,
    },
    {
      name: "Pro learner (monthly billing)",
      arpcUsd: PLAN_PRICING.pro.monthlyUsd * 12,
      requiredFor100M: requiredCustomersForTarget(PLAN_PRICING.pro.monthlyUsd * 12),
      tag: "MODEL_ESTIMATE" as EvidenceTag,
    },
    {
      name: "Pro learner (annual billing)",
      arpcUsd: PLAN_PRICING.pro.annualUsd,
      requiredFor100M: requiredCustomersForTarget(PLAN_PRICING.pro.annualUsd),
      tag: "MODEL_ESTIMATE" as EvidenceTag,
    },
    {
      name: "School & Partner (illustrative Custom ACV)",
      arpcUsd: 2400,
      requiredFor100M: requiredCustomersForTarget(2400),
      tag: "ASSUMPTION" as EvidenceTag,
    },
  ];

  const scenarios: ScenarioResult[] = [
    evaluateScenario({
      id: "conservative",
      label: "Conservative (Year 3 illustrative)",
      plusAnnualCustomers: 5_000,
      proAnnualCustomers: 1_500,
      schoolAccounts: 40,
      assumedSchoolArpcUsd: 2_400,
      directCostPerB2cMonthlyUsd: 2.1,
      directCostPerSchoolMonthlyUsd: 45,
      assumedCacUsd: 18,
    }),
    evaluateScenario({
      id: "base",
      label: "Base (Regional expansion illustrative)",
      plusAnnualCustomers: 50_000,
      proAnnualCustomers: 15_000,
      schoolAccounts: 500,
      assumedSchoolArpcUsd: 3_600,
      directCostPerB2cMonthlyUsd: 1.65,
      directCostPerSchoolMonthlyUsd: 40,
      assumedCacUsd: 22,
    }),
    evaluateScenario({
      id: "upside",
      label: "Upside (Multi-country B2C + Schools)",
      plusAnnualCustomers: 300_000,
      proAnnualCustomers: 120_000,
      schoolAccounts: 10_000,
      assumedSchoolArpcUsd: 4_800,
      directCostPerB2cMonthlyUsd: 1.35,
      directCostPerSchoolMonthlyUsd: 38,
      assumedCacUsd: 28,
    }),
  ];

  return {
    targetAnnualRevenueUsd: TARGET_ANNUAL_REVENUE_USD,
    fxNote: `1 USD = ${USD_TO_BDT_RATE} BDT (project display rate; not a live FX feed)`,
    currentRevenueReliability: "R1" as const,
    currentVerifiedAnnualRevenueUsd: 0,
    feasibilityStatus: "NOT_ESTABLISHED" as FeasibilityStatus,
    limitations: [
      "Pre-revenue prototype: zero verified paid customers, signed contracts, or LOIs recorded in this repository.",
      "Direct cost-to-serve assumptions (AI inference, database/hosting, payment processing, support) are modeled estimates, not audited actuals.",
      "Reaching USD 100M/year solely from B2C subscriptions requires 416,667 Pro or 694,445 Plus monthly-equivalent paying learners; institutional/B2B distribution is necessary to lower required customer count.",
    ],
    tiers,
    scenarios,
  };
}

/* -------------------------------------------------------------------------- */
/* AIBC 2026 Section 14.2 — Commercialization & Growth Readiness Score (CGRS) */
/* -------------------------------------------------------------------------- */

export type CgrsDimensionInput = {
  id:
    | "market_problem"
    | "customer_evidence"
    | "revenue_model"
    | "unit_economics"
    | "distribution_gtm"
    | "scalability_readiness"
    | "competitive_differentiation"
    | "execution_governance";
  label: string;
  maxPoints: number;
  /** 0–5 maturity rating, or null when evidence is unavailable (never coerced to 0). */
  maturity: number | null;
  rationale: string;
  tag: EvidenceTag | "OBSERVED";
};

export type CgrsDimensionScore = CgrsDimensionInput & {
  points: number | null;
};

export const CGRS_WEIGHTS = {
  market_problem: 15,
  customer_evidence: 15,
  revenue_model: 20,
  unit_economics: 15,
  distribution_gtm: 10,
  scalability_readiness: 10,
  competitive_differentiation: 10,
  execution_governance: 5,
} as const;

export function computeCgrs(dimensions: CgrsDimensionInput[]) {
  const scored: CgrsDimensionScore[] = dimensions.map((d) => {
    if (d.maturity === null || !Number.isFinite(d.maturity)) {
      return { ...d, points: null };
    }
    const clamped = Math.min(5, Math.max(0, d.maturity));
    const points = Math.round(((d.maxPoints * clamped) / 5) * 100) / 100;
    return { ...d, maturity: clamped, points };
  });

  const maxTotal = scored.reduce((s, d) => s + d.maxPoints, 0);
  const scoredDims = scored.filter((d) => d.points !== null);
  const observedPoints = Math.round(scoredDims.reduce((s, d) => s + (d.points ?? 0), 0) * 100) / 100;
  const scoredMaxPoints = scoredDims.reduce((s, d) => s + d.maxPoints, 0);
  const missingCount = scored.length - scoredDims.length;

  return {
    dimensions: scored,
    maxTotal,
    observedPoints,
    scoredMaxPoints,
    missingCount,
    totalScore: missingCount === 0 ? observedPoints : null,
  };
}

export function buildLearnovaCgrsAssessment() {
  const result = computeCgrs([
    {
      id: "market_problem",
      label: "Market & Problem Evidence",
      maxPoints: CGRS_WEIGHTS.market_problem,
      maturity: 1,
      rationale: "K-12 bilingual tutoring problem is clearly articulated; independent TAM/SAM/SOM sizing and Bangladesh school willingness-to-pay research remain unverified.",
      tag: "ASSUMPTION",
    },
    {
      id: "customer_evidence",
      label: "Customer & Demand Evidence",
      maxPoints: CGRS_WEIGHTS.customer_evidence,
      maturity: 1,
      rationale: "Prototype supports real learner flows; zero verified paying customers, signed pilots, or LOIs recorded in repository.",
      tag: "NOT_ESTABLISHED",
    },
    {
      id: "revenue_model",
      label: "Revenue Model & Pricing Logic",
      maxPoints: CGRS_WEIGHTS.revenue_model,
      maturity: 1,
      rationale: "Transparent published pricing tiers ($0 / $12 / $20 / Custom; 1 USD = 100 BDT display rate); checkout gateway & verified renewals not yet live.",
      tag: "MODEL_ESTIMATE",
    },
    {
      id: "unit_economics",
      label: "Unit Economics & Cost-to-Serve",
      maxPoints: CGRS_WEIGHTS.unit_economics,
      maturity: 1,
      rationale: "Deterministic model and token-cost telemetry formulas implemented; audited LLM/hosting/support invoices and real CAC/payback data do not exist yet.",
      tag: "MODEL_ESTIMATE",
    },
    {
      id: "distribution_gtm",
      label: "Distribution & GTM Readiness",
      maxPoints: CGRS_WEIGHTS.distribution_gtm,
      maturity: 0,
      rationale: "No verified institutional channel partners, school procurement pipeline, or teacher referral economics yet.",
      tag: "NOT_ESTABLISHED",
    },
    {
      id: "scalability_readiness",
      label: "Technical & Operational Scalability",
      maxPoints: CGRS_WEIGHTS.scalability_readiness,
      maturity: 2,
      rationale: "Multi-provider Groq/Gemini failover, rate limiting, RLS, CI checks, and pgvector migration exist; load tests and multi-region SLOs are not yet verified.",
      tag: "OBSERVED",
    },
    {
      id: "competitive_differentiation",
      label: "Competitive Differentiation & Defensibility",
      maxPoints: CGRS_WEIGHTS.competitive_differentiation,
      maturity: 2,
      rationale: "Combines Bangla/Banglish/English tutoring, NCTB-cited RAG, 2nd-pass quiz verification, LearnTube strict safety filters, and early-learning modules; proprietary data moat not yet built.",
      tag: "OBSERVED",
    },
    {
      id: "execution_governance",
      label: "Execution, Governance & Compliance",
      maxPoints: CGRS_WEIGHTS.execution_governance,
      maturity: 2,
      rationale: "Strong technical safety/PII/deletion controls and additive SQL migrations; legal review, verified under-13 OTP guardian consent, and audited finances remain planned.",
      tag: "OBSERVED",
    },
  ]);

  return {
    ...result,
    stage: "Pre-revenue working prototype / pre-pilot" as const,
    note: "Honest self-diagnostic per AIBC 2026 Section 14.2. Commercial scores intentionally stay low (no invented traction or demand).",
  };
}

/* -------------------------------------------------------------------------- */
/* AIBC 2026 Section 14.3 — Year 1–5 Projection & Gross vs Operating Margin   */
/* -------------------------------------------------------------------------- */

export type YearlyProjectionInput = {
  year: number;
  newPlusAnnual: number;
  newProAnnual: number;
  newSchools: number;
  annualChurnRate: number;
  assumedSchoolArpcUsd: number;
  directCostPerB2cMonthlyUsd: number;
  directCostPerSchoolMonthlyUsd: number;
  operatingExpensesUsd: number;
};

export type YearlyProjectionRow = {
  year: number;
  activePlus: number;
  activePro: number;
  activeSchools: number;
  revenueUsd: number;
  costOfRevenueUsd: number;
  grossProfitUsd: number;
  grossMarginPct: number | null;
  operatingExpensesUsd: number;
  operatingProfitUsd: number;
  operatingMarginPct: number | null;
  tag: "MODEL_ESTIMATE";
};

export function computeYearByYearProjection(inputs: YearlyProjectionInput[]): YearlyProjectionRow[] {
  let activePlus = 0;
  let activePro = 0;
  let activeSchools = 0;

  return inputs.map((row) => {
    const retention = Math.min(1, Math.max(0, 1 - Math.max(0, row.annualChurnRate)));
    activePlus = Math.round(activePlus * retention + Math.max(0, row.newPlusAnnual));
    activePro = Math.round(activePro * retention + Math.max(0, row.newProAnnual));
    activeSchools = Math.round(activeSchools * retention + Math.max(0, row.newSchools));

    const revenueUsd =
      annualRevenueFromCustomers(activePlus, PLAN_PRICING.plus.annualUsd) +
      annualRevenueFromCustomers(activePro, PLAN_PRICING.pro.annualUsd) +
      annualRevenueFromCustomers(activeSchools, row.assumedSchoolArpcUsd);

    const b2cTotal = activePlus + activePro;
    const costOfRevenueUsd = Math.round(
      b2cTotal * Math.max(0, row.directCostPerB2cMonthlyUsd) * 12 +
        activeSchools * Math.max(0, row.directCostPerSchoolMonthlyUsd) * 12,
    );
    const grossProfitUsd = revenueUsd - costOfRevenueUsd;
    const gm = grossMargin(revenueUsd, costOfRevenueUsd);
    const operatingExpensesUsd = Math.max(0, Math.round(row.operatingExpensesUsd));
    const operatingProfitUsd = grossProfitUsd - operatingExpensesUsd;
    const om = revenueUsd > 0 ? Math.round((operatingProfitUsd / revenueUsd) * 1000) / 10 : null;

    return {
      year: row.year,
      activePlus,
      activePro,
      activeSchools,
      revenueUsd,
      costOfRevenueUsd,
      grossProfitUsd,
      grossMarginPct: gm != null ? Math.round(gm * 1000) / 10 : null,
      operatingExpensesUsd,
      operatingProfitUsd,
      operatingMarginPct: om,
      tag: "MODEL_ESTIMATE",
    };
  });
}

export function buildIllustrativeFiveYearProjection(): YearlyProjectionRow[] {
  return computeYearByYearProjection([
    { year: 1, newPlusAnnual: 1_200, newProAnnual: 300, newSchools: 10, annualChurnRate: 0.28, assumedSchoolArpcUsd: 2_400, directCostPerB2cMonthlyUsd: 2.2, directCostPerSchoolMonthlyUsd: 48, operatingExpensesUsd: 280_000 },
    { year: 2, newPlusAnnual: 4_500, newProAnnual: 1_200, newSchools: 35, annualChurnRate: 0.24, assumedSchoolArpcUsd: 2_800, directCostPerB2cMonthlyUsd: 1.95, directCostPerSchoolMonthlyUsd: 44, operatingExpensesUsd: 750_000 },
    { year: 3, newPlusAnnual: 14_000, newProAnnual: 4_000, newSchools: 120, annualChurnRate: 0.20, assumedSchoolArpcUsd: 3_200, directCostPerB2cMonthlyUsd: 1.75, directCostPerSchoolMonthlyUsd: 42, operatingExpensesUsd: 2_100_000 },
    { year: 4, newPlusAnnual: 40_000, newProAnnual: 12_000, newSchools: 400, annualChurnRate: 0.18, assumedSchoolArpcUsd: 3_600, directCostPerB2cMonthlyUsd: 1.55, directCostPerSchoolMonthlyUsd: 40, operatingExpensesUsd: 5_200_000 },
    { year: 5, newPlusAnnual: 95_000, newProAnnual: 30_000, newSchools: 1_200, annualChurnRate: 0.16, assumedSchoolArpcUsd: 4_000, directCostPerB2cMonthlyUsd: 1.40, directCostPerSchoolMonthlyUsd: 38, operatingExpensesUsd: 12_000_000 },
  ]);
}

/* -------------------------------------------------------------------------- */
/* FDE-G7 Operational Capacity Model (explicit ASSUMPTION / MODEL_ESTIMATE)   */
/* -------------------------------------------------------------------------- */

export type CapacityModelInput = {
  activeLearners: number;
  dailyActiveFraction: number;
  peakConcurrencyFractionOfDau: number;
  avgAiCallsPerDau: number;
  avgTokensPerCall: number;
  supportLearnersPerAgent: number;
  monthlyGrossRevenueUsd: number;
  paymentProcessingFeeRate: number;
};

export function computeG7CapacityModel(input: CapacityModelInput) {
  const activeLearners = Math.max(0, input.activeLearners);
  const dau = Math.round(activeLearners * Math.min(1, Math.max(0, input.dailyActiveFraction)));
  const peakConcurrent = Math.round(dau * Math.min(1, Math.max(0, input.peakConcurrencyFractionOfDau)));
  const aiCallsPerDay = Math.round(dau * Math.max(0, input.avgAiCallsPerDau));
  const tokensPerDay = Math.round(aiCallsPerDay * Math.max(0, input.avgTokensPerCall));
  const requiredSupportAgents =
    input.supportLearnersPerAgent > 0 && activeLearners > 0
      ? Math.ceil(activeLearners / input.supportLearnersPerAgent)
      : null;
  const monthlyPaymentFeesUsd =
    input.monthlyGrossRevenueUsd > 0 && input.paymentProcessingFeeRate >= 0
      ? Math.round(input.monthlyGrossRevenueUsd * input.paymentProcessingFeeRate * 100) / 100
      : null;

  return {
    dau,
    peakConcurrent,
    aiCallsPerDay,
    tokensPerDay,
    requiredSupportAgents,
    monthlyPaymentFeesUsd,
    tag: "MODEL_ESTIMATE" as const,
  };
}

export const TAM_SAM_SOM_DISCLOSURE = {
  status: "NOT_ESTABLISHED" as const,
  tag: "ASSUMPTION" as const,
  tamNote: "Global K-12 & multilingual supplemental AI tutoring market (exact dollar TAM intentionally NOT cited without a verified primary report).",
  samNote: "Bangla/Banglish/English-speaking secondary, early-learning, and coding learners plus private/partner schools in Bangladesh and diaspora markets (requires third-party sizing).",
  somNote: "Initial target post-pilot: 10–50 partner schools and early-adopter B2C learners before regional expansion (no signed contracts yet).",
};

/* -------------------------------------------------------------------------- */
/* Real-Invoice FinOps Reconciliation (MODEL_ESTIMATE vs ACTUAL_BILLED)       */
/* -------------------------------------------------------------------------- */

export type ActualInvoiceInput = {
  monthLabel: string;
  activePayingAccounts: number;
  grossRevenueUsd: number;
  groqBilledUsd: number;
  geminiBilledUsd: number;
  supabaseHostingBilledUsd: number;
  paymentFeesBilledUsd: number;
  supportCostBilledUsd: number;
  modeledCostPerAccountUsd: number;
};

export function reconcileActualUnitEconomics(input: ActualInvoiceInput) {
  const aiBilledUsd = Math.max(0, input.groqBilledUsd) + Math.max(0, input.geminiBilledUsd);
  const totalCostUsd =
    aiBilledUsd +
    Math.max(0, input.supabaseHostingBilledUsd) +
    Math.max(0, input.paymentFeesBilledUsd) +
    Math.max(0, input.supportCostBilledUsd);

  const hasActualRevenue = Number.isFinite(input.grossRevenueUsd) && input.grossRevenueUsd > 0;
  const hasActualSpend = totalCostUsd > 0;
  const hasAccounts = Number.isFinite(input.activePayingAccounts) && input.activePayingAccounts > 0;

  if (!hasActualRevenue && !hasActualSpend) {
    return {
      monthLabel: input.monthLabel,
      costBasis: "NO_ACTUAL_DATA" as const,
      totalCostUsd: 0,
      aiShareOfCostPct: null as number | null,
      actualCostPerAccountUsd: null as number | null,
      varianceVsModelUsd: null as number | null,
      grossMarginPct: null as number | null,
    };
  }

  const actualCostPerAccountUsd = hasAccounts
    ? Math.round((totalCostUsd / input.activePayingAccounts) * 100) / 100
    : null;
  const varianceVsModelUsd =
    actualCostPerAccountUsd != null
      ? Math.round((actualCostPerAccountUsd - Math.max(0, input.modeledCostPerAccountUsd)) * 100) / 100
      : null;
  const gm = hasActualRevenue ? grossMargin(input.grossRevenueUsd, totalCostUsd) : null;

  return {
    monthLabel: input.monthLabel,
    costBasis: "ACTUAL_BILLED" as const,
    totalCostUsd: Math.round(totalCostUsd * 100) / 100,
    aiShareOfCostPct: hasActualSpend ? Math.round((aiBilledUsd / totalCostUsd) * 1000) / 10 : null,
    actualCostPerAccountUsd,
    varianceVsModelUsd,
    grossMarginPct: gm != null ? Math.round(gm * 1000) / 10 : null,
  };
}
