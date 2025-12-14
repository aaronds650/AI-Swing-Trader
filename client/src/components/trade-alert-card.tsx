import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { AIBadge } from "./ai-badge";
import { IndicatorChip, TimeframeBadge } from "./indicator-chip";
import { 
  TrendingUp, 
  TrendingDown, 
  Check, 
  AlertTriangle,
  Target,
  ShieldAlert,
  ArrowUpRight
} from "lucide-react";
import type { TradeAlert } from "@shared/schema";

interface TradeAlertCardProps {
  alert: TradeAlert;
  compact?: boolean;
}

export function TradeAlertCard({ alert, compact = false }: TradeAlertCardProps) {
  const isLong = alert.direction === "long";
  const directionColor = isLong 
    ? "text-emerald-600 dark:text-emerald-400" 
    : "text-rose-600 dark:text-rose-400";
  const directionBg = isLong
    ? "bg-emerald-500/10"
    : "bg-rose-500/10";

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  };

  const calculateRR = (tp: number) => {
    const risk = Math.abs(alert.entryPrice - alert.stopLoss);
    const reward = Math.abs(tp - alert.entryPrice);
    return (reward / risk).toFixed(1);
  };

  const reviewerAI = alert.originatingAI === "openai" ? "grok" : "openai";

  return (
    <Card 
      className="overflow-visible"
      data-testid={`card-alert-${alert.id}`}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <AIBadge ai={alert.originatingAI as "openai" | "grok"} role="scanner" />
            <div className="flex items-center gap-2">
              <span className="text-xl font-semibold font-mono tracking-tight" data-testid={`text-ticker-${alert.id}`}>
                {alert.ticker}
              </span>
              <TimeframeBadge timeframe={alert.timeframe} />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge 
              variant="outline" 
              className={`gap-1 ${directionBg} ${directionColor} border-0`}
              data-testid={`badge-direction-${alert.id}`}
            >
              {isLong ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
              {isLong ? "Long" : "Short"}
            </Badge>
            <Badge 
              variant="secondary"
              className="font-mono text-xs"
              data-testid={`badge-priority-${alert.id}`}
            >
              #{alert.priority}
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-4" data-testid={`grid-params-${alert.id}`}>
          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground flex items-center gap-1">
              <ArrowUpRight className="h-3 w-3" />
              Entry
            </p>
            <p className="text-lg font-mono font-semibold" data-testid={`text-entry-${alert.id}`}>
              {formatPrice(alert.entryPrice)}
            </p>
            {alert.entryRangeLow && alert.entryRangeHigh && (
              <p className="text-[10px] font-mono text-muted-foreground">
                {formatPrice(alert.entryRangeLow)} - {formatPrice(alert.entryRangeHigh)}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground flex items-center gap-1">
              <ShieldAlert className="h-3 w-3" />
              Stop Loss
            </p>
            <p className="text-lg font-mono font-semibold text-rose-600 dark:text-rose-400" data-testid={`text-stoploss-${alert.id}`}>
              {formatPrice(alert.stopLoss)}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground flex items-center gap-1">
              <Target className="h-3 w-3" />
              Targets
            </p>
            <div className="space-y-0.5">
              <p className="text-sm font-mono font-medium text-emerald-600 dark:text-emerald-400" data-testid={`text-tp1-${alert.id}`}>
                TP1: {formatPrice(alert.takeProfit1)} <span className="text-[10px] opacity-60">({calculateRR(alert.takeProfit1)}R)</span>
              </p>
              {alert.takeProfit2 && (
                <p className="text-sm font-mono font-medium text-emerald-600 dark:text-emerald-400" data-testid={`text-tp2-${alert.id}`}>
                  TP2: {formatPrice(alert.takeProfit2)} <span className="text-[10px] opacity-60">({calculateRR(alert.takeProfit2)}R)</span>
                </p>
              )}
              {alert.takeProfit3 && (
                <p className="text-sm font-mono font-medium text-emerald-600 dark:text-emerald-400" data-testid={`text-tp3-${alert.id}`}>
                  TP3: {formatPrice(alert.takeProfit3)} <span className="text-[10px] opacity-60">({calculateRR(alert.takeProfit3)}R)</span>
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1" data-testid={`indicators-${alert.id}`}>
          {alert.indicatorsUsed.map((indicator) => (
            <IndicatorChip key={indicator} indicator={indicator} />
          ))}
        </div>

        <Separator />

        {!compact && (
          <>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <AIBadge ai={alert.originatingAI as "openai" | "grok"} role="scanner" size="sm" />
                <span className="text-xs font-medium text-muted-foreground">Analysis</span>
              </div>
              <p className="text-sm leading-relaxed text-foreground/90" data-testid={`text-rationale-${alert.id}`}>
                {alert.ai1Rationale}
              </p>
            </div>

            <Separator />

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <AIBadge ai={reviewerAI} role="reviewer" size="sm" />
                <span className="text-xs font-medium text-muted-foreground">Peer Review</span>
                {alert.ai2Agreement ? (
                  <Badge variant="outline" className="gap-1 text-[10px] border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <Check className="h-3 w-3" />
                    Agrees
                  </Badge>
                ) : (
                  <Badge variant="outline" className="gap-1 text-[10px] border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400">
                    <AlertTriangle className="h-3 w-3" />
                    Concerns
                  </Badge>
                )}
              </div>
              <p className="text-sm leading-relaxed text-foreground/90" data-testid={`text-commentary-${alert.id}`}>
                {alert.ai2Commentary}
              </p>
            </div>

            {alert.risks && alert.risks.length > 0 && (
              <>
                <Separator />
                <div className="space-y-2">
                  <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    Risks to Consider
                  </p>
                  <ul className="space-y-1">
                    {alert.risks.map((risk, index) => (
                      <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                        <span className="text-amber-500 mt-1">•</span>
                        {risk}
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
