/**
 * WCAG 2.2 AA Automated Accessibility Check — STATUS: READY_NOT_EXECUTED
 * Do NOT claim WCAG certification until this script (plus manual screen-reader checks)
 * has actually been executed against a running build and the JSON report archived.
 *
 * Usage (requires optional dev tools):
 *   npm i -D playwright @axe-core/playwright && npx playwright install chromium
 *   node scripts/a11y-check.mjs --base-url=https://YOUR_VERCEL_DOMAIN
 */
const argUrl = process.argv.find((a) => a.startsWith("--base-url="))?.split("=")[1];
const BASE_URL = (argUrl || process.env.BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
const ROUTES = ["/", "/docs", "/auth"];

async function main() {
  let chromium;
  let AxeBuilder;
  try {
    ({ chromium } = await import("playwright"));
    ({ default: AxeBuilder } = await import("@axe-core/playwright"));
  } catch {
    console.log(
      JSON.stringify(
        {
          status: "NOT_EXECUTED",
          reason: "Optional packages 'playwright' and '@axe-core/playwright' are not installed in this workspace.",
          installHint: "npm i -D playwright @axe-core/playwright && npx playwright install chromium",
          targetRoutes: ROUTES,
        },
        null,
        2,
      ),
    );
    process.exit(0);
  }

  const browser = await chromium.launch();
  const report = [];
  try {
    const page = await browser.newPage();
    for (const route of ROUTES) {
      await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
      report.push({
        route,
        violations: results.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          help: v.help,
          nodes: v.nodes.length,
        })),
      });
    }
  } finally {
    await browser.close();
  }

  const totalViolations = report.reduce((s, r) => s + r.violations.length, 0);
  console.log(JSON.stringify({ status: "EXECUTED", baseUrl: BASE_URL, totalViolations, report }, null, 2));
  if (totalViolations > 0) process.exit(1);
}

main().catch((err) => {
  console.error("[a11y-check] failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
