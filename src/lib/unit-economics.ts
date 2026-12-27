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
