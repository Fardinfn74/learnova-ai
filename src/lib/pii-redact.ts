/**
 * PII redaction & prompt-hygiene utility.
 * Runs deterministically on learner text before external LLM inference
 * and before logging telemetry so personal identifiers are not leaked.
 */

export type RedactionSummary = {
  text: string;
  redactedCount: number;
  categories: string[];
};

const RULES: Array<{ name: string; pattern: RegExp; placeholder: string }> = [
  // API keys / secrets (run before numeric rules so tokens don't get mangled)
  { name: "api_key", pattern: /\b(?:AIza[0-9A-Za-z\-_]{20,}|gsk_[0-9A-Za-z]{20,}|sk-[0-9A-Za-z\-_]{20,}|eyJ[0-9A-Za-z\-_]{10,}\.[0-9A-Za-z\-_]{10,}\.[0-9A-Za-z\-_]{10,})\b/g, placeholder: "[REDACTED_KEY]" },
  // Email addresses
  { name: "email", pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, placeholder: "[REDACTED_EMAIL]" },
  // Bangladesh & international phone numbers (+8801XXXXXXXXX, 01XXXXXXXXX, or +CC XXXX...)
  { name: "phone", pattern: /(?:\+880[\s-]?1[3-9]\d{2}[\s-]?\d{6}|\b01[3-9]\d{2}[\s-]?\d{6}\b|\+\d{1,3}[\s.-]?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4}\b)/g, placeholder: "[REDACTED_PHONE]" },
  // Payment card-like numbers (13–19 digits with optional spaces/hyphens)
  { name: "card", pattern: /\b(?:\d[ -]*?){13,19}\b/g, placeholder: "[REDACTED_CARD]" },
  // Bangladesh NID / long government ID numbers (10, 13, or 17 continuous digits labeled or standalone 10/13/17)
  { name: "nid", pattern: /\b(?:NID|national\s*id|birth\s*cert(?:ificate)?|passport)\s*[:#-]?\s*[A-Z0-9]{6,17}\b/gi, placeholder: "[REDACTED_ID]" },
];

export function redactPii(input: string): RedactionSummary {
  if (!input) return { text: "", redactedCount: 0, categories: [] };
  let text = input;
  let redactedCount = 0;
  const categories = new Set<string>();

  for (const rule of RULES) {
    text = text.replace(rule.pattern, (match) => {
      // Avoid redacting simple math expressions or pure year sequences for card rule
      if (rule.name === "card") {
        const digits = match.replace(/\D/g, "");
        if (digits.length < 13 || digits.length > 19 || !luhnCheck(digits)) return match;
      }
      redactedCount += 1;
      categories.add(rule.name);
      return rule.placeholder;
    });
  }

  return { text, redactedCount, categories: Array.from(categories) };
}

function luhnCheck(digits: string): boolean {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}
