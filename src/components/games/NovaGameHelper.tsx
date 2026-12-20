import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Nova } from "@/components/Nova";
import { Sparkles, HelpCircle, Lightbulb, MessageCircle, X, Send, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { askGameHelper } from "@/lib/learn-ai.functions";
import { RichMathText } from "./MathFormula";

interface NovaGameHelperProps {
  gameTitle: string;
  levelTitle: string;
  hintText: string;
  explanationText?: string;
  onAskNova?: (question: string) => void;
  className?: string;
}

export function NovaGameHelper({
  gameTitle,
  levelTitle,
  hintText,
  explanationText,
  onAskNova,
  className,
}: NovaGameHelperProps) {
  const askServer = useServerFn(askGameHelper);
  // Start collapsed so Nova never blocks the active game board!
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"hint" | "explain" | "ask">("hint");
  const [customQuestion, setCustomQuestion] = useState("");
  const [novaAnswer, setNovaAnswer] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const handleQuestionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = customQuestion.trim();
    if (!q || asking) return;
    setAsking(true);
    setNovaAnswer(null);
    try {
      const reply = await askServer({
        data: { game: `${gameTitle} (${levelTitle})`, question: q, language: "english" },
      });
      setNovaAnswer(reply);
    } catch {
      setNovaAnswer(`Tip for ${levelTitle}: ${hintText}`);
    } finally {
      setAsking(false);
      onAskNova?.(q);
      setCustomQuestion("");
    }
  };

  return (
    <div className={cn("relative z-30", className)}>
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="group flex items-center gap-2 bg-card/95 backdrop-blur-md border border-amber-500/40 hover:border-amber-500 text-foreground px-3 py-1.5 rounded-full shadow-lg transition hover:scale-105"
          aria-label="Open Nova game helper"
        >
          <Nova size={26} float={false} glow={false} />
          <span className="text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
            Hint & Nova <Sparkles className="h-3 w-3" aria-hidden />
          </span>
        </button>
      ) : (
        <div className="bg-card/95 backdrop-blur-xl border border-amber-500/40 rounded-3xl p-4 shadow-2xl w-[min(92vw,340px)] space-y-3 text-foreground">
          <div className="flex items-center justify-between pb-2 border-b border-border/40">
            <div className="flex items-center gap-2.5 min-w-0">
              <Nova size={36} float={false} glow={false} />
              <div className="min-w-0">
                <h4 className="text-xs font-bold flex items-center gap-1 text-amber-600 dark:text-amber-400">
                  Nova Helper <Sparkles className="h-3 w-3" aria-hidden />
                </h4>
                <p className="text-[11px] text-muted-foreground font-medium truncate">{levelTitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close helper"
              className="p-1.5 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1 bg-muted/60 p-1 rounded-xl text-xs font-semibold">
            <button type="button" onClick={() => setActiveTab("hint")} className={cn("py-1.5 rounded-lg flex items-center justify-center gap-1 transition", activeTab === "hint" ? "bg-amber-500 text-white" : "text-muted-foreground")}>
              <Lightbulb className="h-3.5 w-3.5" aria-hidden /> Hint
            </button>
            <button type="button" onClick={() => setActiveTab("explain")} className={cn("py-1.5 rounded-lg flex items-center justify-center gap-1 transition", activeTab === "explain" ? "bg-amber-500 text-white" : "text-muted-foreground")}>
              <HelpCircle className="h-3.5 w-3.5" aria-hidden /> Learn
            </button>
            <button type="button" onClick={() => setActiveTab("ask")} className={cn("py-1.5 rounded-lg flex items-center justify-center gap-1 transition", activeTab === "ask" ? "bg-amber-500 text-white" : "text-muted-foreground")}>
              <MessageCircle className="h-3.5 w-3.5" aria-hidden /> Ask
            </button>
          </div>

          <div className="bg-muted/40 rounded-2xl p-3 text-xs leading-relaxed border border-border/30 min-h-[64px]">
            {activeTab === "hint" && <RichMathText text={hintText} className="text-foreground/90" />}
            {activeTab === "explain" && (
              <RichMathText
                text={explanationText || `${gameTitle} builds intuitive mastery through interactive experiments.`}
                className="text-foreground/90"
              />
            )}
            {activeTab === "ask" && (
              <div className="space-y-2">
                {novaAnswer ? (
                  <div className="space-y-1.5">
                    <p className="text-foreground/90 bg-card/80 p-2 rounded-xl border border-amber-500/20">{novaAnswer}</p>
                    <button type="button" onClick={() => setNovaAnswer(null)} className="text-[11px] text-amber-600 dark:text-amber-400 hover:underline font-semibold">
                      Ask another question
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleQuestionSubmit} className="flex gap-1.5">
                    <input
                      type="text"
                      value={customQuestion}
                      onChange={(e) => setCustomQuestion(e.target.value)}
                      placeholder="Ask Nova about this level…"
                      className="flex-1 bg-card border border-border rounded-xl px-2.5 py-1.5 text-xs outline-none focus:ring-2 focus:ring-amber-500/40"
                    />
                    <button type="submit" disabled={asking} className="bg-amber-500 hover:bg-amber-600 text-white px-3 py-1.5 rounded-xl font-bold disabled:opacity-50" aria-label="Send question">
                      {asking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
