/**
 * Sandbox-ready payment adapter contract for Stripe (global USD), SSLCommerz & bKash (BDT).
 * Honesty notice: Zero live payment charges, subscriptions, or verified revenue are active.
 * Until merchant env vars are configured, createCheckoutIntent() always returns NOT_CONFIGURED.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { PLAN_PRICING, USD_TO_BDT_RATE } from "./unit-economics";

export type BillingProvider = "stripe" | "sslcommerz" | "bkash";
export type PaidTierId = "plus" | "pro";
export type BillingInterval = "monthly" | "annual";

export const PROVIDER_REQUIRED_ENV: Record<BillingProvider, string[]> = {
  stripe: ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"],
  sslcommerz: ["SSLCOMMERZ_STORE_ID", "SSLCOMMERZ_STORE_PASSWORD"],
  bkash: ["BKASH_APP_KEY", "BKASH_APP_SECRET", "BKASH_USERNAME", "BKASH_PASSWORD"],
};

export function getProviderConfigStatus(provider: BillingProvider, env: Record<string, string | undefined> = process.env) {
  const required = PROVIDER_REQUIRED_ENV[provider];
  const missingEnvVars = required.filter((k) => !env[k]);
  return {
    provider,
    configured: missingEnvVars.length === 0,
    missingEnvVars,
  };
}

export function resolvePlanPrice(tier: PaidTierId, interval: BillingInterval, currency: "USD" | "BDT") {
  const plan = PLAN_PRICING[tier];
  const amount =
    currency === "USD"
      ? interval === "monthly"
        ? plan.monthlyUsd
        : plan.annualUsd
      : interval === "monthly"
        ? plan.monthlyBdt
        : plan.annualBdt;
  return {
    tier,
    interval,
    currency,
    amount,
    fxDisplayRate: USD_TO_BDT_RATE,
  };
}

export function createCheckoutIntent(input: {
  provider: BillingProvider;
  tier: PaidTierId;
  interval: BillingInterval;
  currency: "USD" | "BDT";
  userId: string;
  env?: Record<string, string | undefined>;
}) {
  const price = resolvePlanPrice(input.tier, input.interval, input.currency);
  const cfg = getProviderConfigStatus(input.provider, input.env ?? process.env);

  if (!cfg.configured) {
    return {
      ready: false as const,
      status: "NOT_CONFIGURED" as const,
      provider: input.provider,
      missingEnvVars: cfg.missingEnvVars,
      price,
      checkoutUrl: null,
    };
  }

  // Real gateway API calls intentionally deferred until merchant sandbox accounts are activated.
  return {
    ready: false as const,
    status: "ADAPTER_PENDING_MERCHANT_SANDBOX" as const,
    provider: input.provider,
    missingEnvVars: [] as string[],
    price,
    checkoutUrl: null,
  };
}

/** Constant-time HMAC-SHA256 webhook signature verifier (prevents timing & tampering attacks). */
export function verifyWebhookSignature(rawBody: string, signatureHex: string, secret: string): boolean {
  if (!rawBody || !signatureHex || !secret) return false;
  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  const normalizedSig = signatureHex.replace(/^sha256=/i, "").trim().toLowerCase();
  if (normalizedSig.length !== expected.length || !/^[a-f0-9]+$/.test(normalizedSig)) return false;
  return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(normalizedSig, "hex"));
}
