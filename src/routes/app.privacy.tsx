import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { ShieldCheck, Lock, Download, Trash2, AlertTriangle, CheckCircle2, FileText } from "lucide-react";
import { toast } from "sonner";
import {
  deleteMyLearningData,
  exportMyLearningData,
  getGuardianConsent,
  requestGuardianOtp,
  revokeGuardianConsent,
  saveGuardianConsent,
  verifyGuardianOtp,
} from "@/lib/privacy.functions";
import { triggerDownload } from "@/lib/data-export";
import { isDemoActive } from "@/lib/demo-mode";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/app/privacy")({
  component: PrivacyPage,
});

const GUARDIAN_CONSENT_KEY = "learnova_guardian_consent_v1";

type GuardianPref = {
  isMinorMode: boolean;
  guardianAcknowledged: boolean;
  updatedAt: string;
};

function PrivacyPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const exportFn = useServerFn(exportMyLearningData);
  const deleteFn = useServerFn(deleteMyLearningData);
  const getConsentFn = useServerFn(getGuardianConsent);
  const saveConsentFn = useServerFn(saveGuardianConsent);
  const requestOtpFn = useServerFn(requestGuardianOtp);
  const verifyOtpFn = useServerFn(verifyGuardianOtp);
  const revokeConsentFn = useServerFn(revokeGuardianConsent);
  const demoActive = isDemoActive();

  const [pref, setPref] = useState<GuardianPref>({
    isMinorMode: true,
    guardianAcknowledged: false,
    updatedAt: "",
  });
  const [consentSource, setConsentSource] = useState<"db" | "local">("local");
  const [verificationMethod, setVerificationMethod] = useState<string>("self_attested");
  const [guardianEmail, setGuardianEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpStatus, setOtpStatus] = useState<string | null>(null);
  const [busyOtp, setBusyOtp] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [busyExport, setBusyExport] = useState(false);
  const [busyDelete, setBusyDelete] = useState(false);
  const [deletedSummary, setDeletedSummary] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    try {
      const raw = localStorage.getItem(GUARDIAN_CONSENT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<GuardianPref>;
        setPref({
          isMinorMode: Boolean(parsed.isMinorMode),
          guardianAcknowledged: Boolean(parsed.guardianAcknowledged),
          updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
        });
      }
    } catch {
      /* ignore invalid local preference */
    }
    if (user) {
      getConsentFn()
        .then((row) => {
          if (!active || !row) return;
          setPref({
            isMinorMode: row.isMinorMode,
            guardianAcknowledged: row.guardianAcknowledged,
            updatedAt: row.updatedAt ?? "",
          });
          setConsentSource("db");
          setVerificationMethod(row.verificationMethod);
        })
        .catch(() => {
          /* migration not yet applied; keep local fallback */
        });
    }
    return () => {
      active = false;
    };
  }, [user, getConsentFn]);

  async function updatePref(patch: Partial<GuardianPref>) {
    const next: GuardianPref = { ...pref, ...patch, updatedAt: new Date().toISOString() };
    setPref(next);
    try {
      localStorage.setItem(GUARDIAN_CONSENT_KEY, JSON.stringify(next));
    } catch {
      /* ignore local storage errors */
    }
    if (!user) {
      setConsentSource("local");
      toast.success("Privacy preference saved locally on this device.");
      return;
    }
    try {
      const saved = await saveConsentFn({
        data: { isMinorMode: next.isMinorMode, guardianAcknowledged: next.guardianAcknowledged },
      });
      if (saved.persisted) {
        setConsentSource("db");
        setPref({
          isMinorMode: saved.isMinorMode,
          guardianAcknowledged: saved.guardianAcknowledged,
          updatedAt: saved.updatedAt ?? next.updatedAt,
        });
        toast.success("Self-attested guardian preference saved to your account.");
      } else {
        setConsentSource("local");
        toast.success("Saved locally (apply migration 20261227000100 to persist server-side).");
      }
    } catch {
      setConsentSource("local");
      toast.success("Saved locally on this device.");
    }
  }

  async function handleExport() {
    if (!user) {
      toast.error("Sign in with a learner account to export stored database records.");
      return;
    }
    setBusyExport(true);
    try {
      const payload = await exportFn();
      triggerDownload(
        `learnova-learning-data-${new Date().toISOString().slice(0, 10)}.json`,
        JSON.stringify(payload, null, 2),
        "application/json;charset=utf-8",
      );
      toast.success("Learning data exported as JSON.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed.");
    } finally {
      setBusyExport(false);
    }
  }

  async function handleDelete() {
    if (!user) {
      toast.error("Sign in with a learner account to delete server-side records.");
      return;
    }
    if (confirmText.trim().toUpperCase() !== "DELETE") {
      toast.error('Type "DELETE" to confirm permanent deletion.');
      return;
    }
    setBusyDelete(true);
    setDeletedSummary(null);
    try {
      const res = await deleteFn();
      setConfirmText("");
      setDeletedSummary(
        `Removed ${res.notes_deleted} notes, ${res.threads_deleted} chat threads, and ${res.quizzes_deleted} quizzes.`,
      );
      qc.invalidateQueries();
      toast.success("Your learning data has been deleted.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Deletion failed.");
    } finally {
      setBusyDelete(false);
    }
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      <div className="glass rounded-3xl p-6 md:p-8 shadow-glow flex items-start gap-4">
        <div className="h-12 w-12 rounded-2xl gradient-hero grid place-items-center text-white shrink-0">
          <ShieldCheck className="h-6 w-6" aria-hidden />
        </div>
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Minors' Privacy, Safety & Data Controls</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Built for students, parents, and schools — export your learning records anytime, erase stored learning history, and review how Learnova protects younger learners.
          </p>
        </div>
      </div>

      <section className="glass rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Lock className="h-5 w-5 text-emerald-500" aria-hidden />
          Active Safeguards (Enforced in Code)
        </h2>
        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          {[
            { title: "PII redaction before AI", desc: "Emails, Bangladesh/international phone numbers, API keys, Luhn-checked cards, and labeled IDs are scrubbed before Groq/Gemini calls." },
            { title: "LearnTube strict education filter", desc: "Uses youtube-nocookie.com embeds, category=27, safeSearch=strict, duration floor, and anti-NSFW/brainrot blocking." },
            { title: "Self-harm crisis care (EN & BN)", desc: "Distress messages trigger compassionate Bangla/English replies referencing a trusted adult and Bangladesh 999 helpline." },
            { title: "Zero ads & isolated data", desc: "Row-Level Security (RLS) restricts every learner's threads, notes, quizzes, and XP to their own account." },
          ].map((item) => (
            <div key={item.title} className="rounded-xl border border-border/60 bg-card/50 p-4 space-y-1">
              <div className="font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" aria-hidden />
                {item.title}
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="glass rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Parent / Guardian Consent Preference</h2>
          <span
            className={
              consentSource === "db"
                ? "text-[11px] font-semibold rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5"
                : "text-[11px] font-semibold rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2.5 py-0.5"
            }
          >
            {consentSource === "db"
              ? "Saved to account DB (self-attested) · OTP check PLANNED"
              : "Device preference · DB RPC ready · OTP check PLANNED"}
          </span>
        </div>
        <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
          Learners under 13 should use Learnova with parent, guardian, or teacher consent. This toggle records a local device preference during pre-pilot review. Full verifiable parental consent (email/OTP verification and server-enforced consent audit log) is required and planned before public minor onboarding.
        </p>
        <div className="space-y-3 text-sm">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={pref.isMinorMode}
              onChange={(e) => updatePref({ isMinorMode: e.target.checked })}
              className="mt-1 h-4 w-4 accent-primary"
            />
            <span>
              <span className="font-semibold block">Enable minor-safe defaults</span>
              <span className="text-xs text-muted-foreground">Prioritizes age-appropriate tutoring and distraction-free study resources.</span>
            </span>
          </label>
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={pref.guardianAcknowledged}
              onChange={(e) => updatePref({ guardianAcknowledged: e.target.checked })}
              className="mt-1 h-4 w-4 accent-primary"
            />
            <span>
              <span className="font-semibold block">Guardian / teacher acknowledgment</span>
              <span className="text-xs text-muted-foreground">
                A parent, guardian, or supervising educator has reviewed these privacy protections.
              </span>
            </span>
          </label>
          {pref.updatedAt && (
            <div className="text-[11px] text-muted-foreground" role="status" aria-live="polite">
              Last updated ({consentSource === "db" ? `account DB · ${verificationMethod}` : "local device"}): {new Date(pref.updatedAt).toLocaleString()}
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-border/50 space-y-3">
          <div className="text-xs font-semibold">Adult Email/OTP Verification (Hashed Challenge Flow)</div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Stores only SHA-256 hashes of the guardian email and 6-digit code in <code>guardian_consent_requests</code> (15-min expiry, max 5 attempts). Live email delivery requires <code>RESEND_API_KEY</code> and <code>GUARDIAN_EMAIL_FROM</code>; until configured, verification remains <code>PLANNED</code>.
          </p>
          <div className="grid sm:grid-cols-[1fr_auto] gap-2">
            <input
              type="email"
              value={guardianEmail}
              onChange={(e) => setGuardianEmail(e.target.value)}
              placeholder="parent@example.com"
              aria-label="Guardian email address"
              disabled={!user || busyOtp}
              className="rounded-xl border border-border bg-card px-3 py-2 text-sm disabled:opacity-50"
            />
            <button
              type="button"
              disabled={!user || busyOtp || !guardianEmail.includes("@")}
              onClick={async () => {
                setBusyOtp(true);
                try {
                  const res = await requestOtpFn({ data: { guardianEmail: guardianEmail.trim() } });
                  setOtpStatus(res.message);
                  if (res.sent) toast.success("Verification code emailed to guardian.");
                  else toast.info(res.message);
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Could not send code.");
                } finally {
                  setBusyOtp(false);
                }
              }}
              className="rounded-xl border border-primary/40 bg-primary/10 px-4 py-2 text-xs font-semibold text-primary disabled:opacity-50"
            >
              Send Code
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="6-digit OTP"
              aria-label="6-digit guardian verification code"
              disabled={!user || busyOtp}
              className="w-36 rounded-xl border border-border bg-card px-3 py-2 text-sm font-mono tracking-widest disabled:opacity-50"
            />
            <button
              type="button"
              disabled={!user || busyOtp || otpCode.length !== 6}
              onClick={async () => {
                setBusyOtp(true);
                try {
                  const res = await verifyOtpFn({ data: { code: otpCode } });
                  setVerificationMethod(res.verificationMethod);
                  setOtpStatus(res.verified ? "Verified via guardian email OTP." : "Code did not match.");
                  if (res.verified) {
                    setOtpCode("");
                    toast.success("Guardian consent verified.");
                  } else {
                    toast.error("Incorrect code.");
                  }
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Verification failed.");
                } finally {
                  setBusyOtp(false);
                }
              }}
              className="rounded-xl gradient-hero px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
            >
              Verify Code
            </button>
            <button
              type="button"
              disabled={!user || busyOtp || verificationMethod === "self_attested"}
              onClick={async () => {
                setBusyOtp(true);
                try {
                  const res = await revokeConsentFn();
                  setVerificationMethod(res.verificationMethod);
                  setOtpStatus("Verified consent revoked back to self-attested.");
                  toast.success("Guardian verification revoked.");
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Revocation failed.");
                } finally {
                  setBusyOtp(false);
                }
              }}
              className="rounded-xl border border-border px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted disabled:opacity-50"
            >
              Revoke Verification
            </button>
          </div>
          {otpStatus && (
            <div role="status" aria-live="polite" className="text-[11px] font-medium text-foreground">
              {otpStatus}
            </div>
          )}
        </div>
      </section>

      <section className="grid md:grid-cols-2 gap-4">
        <div className="glass rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Download className="h-4 w-4 text-primary" aria-hidden />
            Export My Learning Data
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Download a portable JSON archive of your profile, chat thread metadata, study notes, quizzes, quiz attempts, badges, and XP events.
          </p>
          <button
            type="button"
            disabled={busyExport || !user}
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-xl gradient-hero px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden />
            {busyExport ? "Preparing export..." : "Download JSON Export"}
          </button>
          {!user && demoActive && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300">
              Judge Demo mode uses local sample data only — sign in to export live database records.
            </p>
          )}
        </div>

        <div className="glass rounded-2xl p-6 space-y-3 border border-destructive/30">
          <h2 className="text-base font-bold flex items-center gap-2 text-destructive">
            <Trash2 className="h-4 w-4" aria-hidden />
            Delete My Learning Data
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Calls the Supabase RPC <code className="text-[11px]">delete_my_learning_data()</code> to permanently delete your notes, chat threads, quizzes, video progress, and personal knowledge chunks.
          </p>
          <input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder='Type "DELETE" to confirm'
            aria-label="Confirmation text to delete learning data"
            disabled={!user}
            className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm disabled:opacity-50"
          />
          <button
            type="button"
            disabled={busyDelete || !user || confirmText.trim().toUpperCase() !== "DELETE"}
            onClick={handleDelete}
            className="inline-flex items-center gap-2 rounded-xl bg-destructive px-4 py-2.5 text-sm font-semibold text-destructive-foreground disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
            {busyDelete ? "Deleting..." : "Permanently Delete Learning Data"}
          </button>
          {deletedSummary && (
            <div role="status" aria-live="polite" className="text-xs font-medium text-emerald-700 dark:text-emerald-300">{deletedSummary}</div>
          )}
          {!user && demoActive && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-1">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Disabled in Judge Demo mode (no server account attached).
            </p>
          )}
        </div>
      </section>

      <div className="glass rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary shrink-0" aria-hidden />
          <span>Full architecture, data lifecycle matrix, and unit-economics disclosures live in Docs.</span>
        </div>
        <Link to="/docs" className="font-semibold text-primary hover:underline">
          View Architecture & Docs →
        </Link>
      </div>
    </div>
  );
}
