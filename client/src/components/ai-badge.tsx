import { Badge } from "@/components/ui/badge";
import { Bot, Cpu } from "lucide-react";

interface AIBadgeProps {
  ai: "openai" | "grok";
  role: "scanner" | "reviewer";
  size?: "sm" | "default";
}

export function AIBadge({ ai, role, size = "default" }: AIBadgeProps) {
  const isOpenAI = ai === "openai";
  
  const iconClasses = size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5";
  const textClasses = size === "sm" ? "text-[10px]" : "text-xs";
  
  return (
    <Badge
      variant="outline"
      className={`gap-1 font-mono ${textClasses} ${
        isOpenAI 
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" 
          : "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400"
      }`}
      data-testid={`badge-ai-${ai}-${role}`}
    >
      {isOpenAI ? <Bot className={iconClasses} /> : <Cpu className={iconClasses} />}
      <span className="uppercase">{isOpenAI ? "GPT" : "Grok"}</span>
      <span className="opacity-60">#{role === "scanner" ? "1" : "2"}</span>
    </Badge>
  );
}
