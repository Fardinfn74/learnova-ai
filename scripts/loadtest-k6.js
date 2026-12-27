/**
 * k6 Load & Resilience Test Harness — STATUS: READY_NOT_EXECUTED
 * Do NOT claim load-test results until this script has actually been run against
 * your staging or production deployment and the summary JSON archived.
 *
 * Usage (requires k6 installed locally or via Docker):
 *   k6 run -e BASE_URL=https://your-app.vercel.app scripts/loadtest-k6.js --summary-export=loadtest-summary.json
 *
 * Intentionally avoids hitting paid LLM endpoints (/api/chat) in the default ramp
 * so smoke/capacity verification does not burn Groq/Gemini quota unexpectedly.
 */
import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = (__ENV.BASE_URL || "http://localhost:3000").replace(/\/+$/, "");

export const options = {
  stages: [
    { duration: "20s", target: 10 }, // warm-up
    { duration: "40s", target: 50 }, // classroom bell spike
    { duration: "30s", target: 100 }, // multi-school peak
    { duration: "20s", target: 0 }, // ramp down
  ],
  thresholds: {
    http_req_failed: ["rate<0.02"], // < 2% error budget (matches DEFAULT_SLO_TARGETS)
    http_req_duration: ["p(95)<2500"], // p95 < 2.5s
  },
};

export default function () {
  const health = http.get(`${BASE_URL}/api/health`);
  check(health, {
    "health status 200": (r) => r.status === 200,
    "health reports ok": (r) => String(r.body || "").includes('"status":"ok"'),
  });

  const stats = http.get(`${BASE_URL}/api/admin/stats`);
  check(stats, {
    "stats status 200": (r) => r.status === 200,
  });

  const docs = http.get(`${BASE_URL}/docs`);
  check(docs, {
    "docs status 200": (r) => r.status === 200,
  });

  sleep(0.5);
}
