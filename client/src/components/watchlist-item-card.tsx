import { Badge } from "@/components/ui/badge";
import { AIBadge } from "./ai-badge";
import { TimeframeBadge } from "./indicator-chip";
import { TrendingUp, TrendingDown, Clock, Zap } from "lucide-react";
import type { WatchlistItem } from "@shared/schema";

interface WatchlistItemCardProps {
  item: WatchlistItem;
  onClick?: () => void;
}

export function WatchlistItemCard({ item, onClick }: WatchlistItemCardProps) {
  const isLong = item.direction === "long";
  const directionColor = isLong 
    ? "text-emerald-600 dark:text-emerald-400" 
    : "text-rose-600 dark:text-rose-400";

  const proximityColor = {
    close: "bg-amber-500/20 text-amber-600 dark:text-amber-400 border-amber-500/30",
    moderate: "bg-muted text-muted-foreground border-muted",
    far: "bg-muted/50 text-muted-foreground/70 border-muted/50",
  }[item.proximityToTrigger || "moderate"];

  const formatPrice = (price: number | null) => {
    if (!price) return "—";
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
    }).format(price);
  };

  const formatTimeAgo = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - new Date(date).getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return "Just now";
  };

  return (
    <div 
      className="p-3 rounded-md bg-card/50 hover-elevate cursor-pointer space-y-2"
      onClick={onClick}
      data-testid={`watchlist-item-${item.id}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono font-semibold text-sm" data-testid={`watchlist-ticker-${item.id}`}>
            {item.ticker}
          </span>
          <TimeframeBadge timeframe={item.timeframe} />
          {isLong ? (
            <TrendingUp className={`h-3.5 w-3.5 ${directionColor}`} />
          ) : (
            <TrendingDown className={`h-3.5 w-3.5 ${directionColor}`} />
          )}
        </div>
        {item.proximityToTrigger === "close" && (
          <Zap className="h-3.5 w-3.5 text-amber-500 animate-pulse" />
        )}
      </div>

      <p className="text-xs text-muted-foreground line-clamp-2">
        {item.setupDescription}
      </p>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <AIBadge ai={item.originatingAI as "openai" | "grok"} role="scanner" size="sm" />
        </div>
        <div className="flex items-center gap-2">
          {item.potentialEntry && (
            <span className="text-[10px] font-mono text-muted-foreground">
              ~{formatPrice(item.potentialEntry)}
            </span>
          )}
          <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${proximityColor}`}>
            {item.proximityToTrigger === "close" ? "Close" : item.proximityToTrigger === "far" ? "Forming" : "Building"}
          </Badge>
        </div>
      </div>

      <div className="flex items-center justify-between pt-1 border-t border-border/50">
        <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
          <Clock className="h-3 w-3" />
          {formatTimeAgo(item.addedAt)}
        </div>
        <span className="text-[10px] text-muted-foreground font-mono">
          {item.scansRemaining} scans left
        </span>
      </div>
    </div>
  );
}
