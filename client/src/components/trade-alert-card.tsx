import { useState } from "react";
import { Card, CardContent, CardHeader, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AIBadge } from "./ai-badge";
import { IndicatorChip, TimeframeBadge } from "./indicator-chip";
import { 
  TrendingUp, 
  TrendingDown, 
  Check, 
  AlertTriangle,
  Target,
  ShieldAlert,
  ArrowUpRight,
  ClipboardCheck,
  XCircle,
  CheckCircle,
  Zap,
  Gauge
} from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { TradeAlert, TradeOutcome } from "@shared/schema";

interface TradeAlertCardProps {
  alert: TradeAlert;
  compact?: boolean;
}

export function TradeAlertCard({ alert, compact = false }: TradeAlertCardProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedOutcome, setSelectedOutcome] = useState<string | null>(null);
  const [exitPrice, setExitPrice] = useState("");
  const [notes, setNotes] = useState("");
  const { toast } = useToast();

  const { data: existingOutcomes = [] } = useQuery<TradeOutcome[]>({
    queryKey: ['/api/alerts', alert.id, 'outcomes'],
  });

  const hasOutcome = existingOutcomes.length > 0;
  const isClosed = alert.status === 'closed' || hasOutcome;

  const outcomeMutation = useMutation({
    mutationFn: async (data: { outcome: string; exitPrice?: number; notes?: string }) => {
      const response = await apiRequest("POST", "/api/outcomes", {
        alertId: alert.id,
        outcome: data.outcome,
        exitPrice: data.exitPrice,
        profitLossPercent: data.exitPrice ? ((data.exitPrice - alert.entryPrice) / alert.entryPrice) * 100 * (alert.direction === 'long' ? 1 : -1) : null,
        notes: data.notes || null,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/alerts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/alerts', alert.id, 'outcomes'] });
      queryClient.invalidateQueries({ queryKey: ['/api/outcomes'] });
      setDialogOpen(false);
      setSelectedOutcome(null);
      setExitPrice("");
      setNotes("");
      toast({ title: "Outcome recorded", description: "Trade result has been logged successfully." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to record outcome.", variant: "destructive" });
    },
  });

  const handleQuickOutcome = (outcome: string) => {
    setSelectedOutcome(outcome);
  };

  const handleSubmitOutcome = () => {
    if (!selectedOutcome) return;
    outcomeMutation.mutate({
      outcome: selectedOutcome,
      exitPrice: exitPrice ? parseFloat(exitPrice) : undefined,
      notes: notes || undefined,
    });
  };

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
              className={`gap-1 ${
                alert.confidence === 'high' 
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' 
                  : alert.confidence === 'medium'
                  ? 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                  : 'border-muted-foreground/30 bg-muted/50 text-muted-foreground'
              }`}
              data-testid={`badge-confidence-${alert.id}`}
            >
              {alert.confidence === 'high' ? <Zap className="h-3 w-3" /> : <Gauge className="h-3 w-3" />}
              {alert.confidence.charAt(0).toUpperCase() + alert.confidence.slice(1)}
            </Badge>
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

      {!compact && (
        <CardFooter className="pt-0">
          {isClosed ? (
            <div className="flex items-center gap-2 w-full">
              <Badge variant="secondary" className="gap-1">
                <CheckCircle className="h-3 w-3" />
                {existingOutcomes[0]?.outcome.replace('_', ' ').toUpperCase() || 'Closed'}
              </Badge>
              {existingOutcomes[0]?.profitLossPercent !== null && (
                <span className={`text-sm font-mono ${(existingOutcomes[0]?.profitLossPercent ?? 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {(existingOutcomes[0]?.profitLossPercent ?? 0) >= 0 ? '+' : ''}{existingOutcomes[0]?.profitLossPercent?.toFixed(2)}%
                </span>
              )}
            </div>
          ) : (
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="w-full gap-2" data-testid={`button-log-outcome-${alert.id}`}>
                  <ClipboardCheck className="h-4 w-4" />
                  Log Outcome
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Log Trade Outcome - {alert.ticker}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant={selectedOutcome === 'sl_hit' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => handleQuickOutcome('sl_hit')}
                      className="gap-1"
                      data-testid="button-outcome-sl"
                    >
                      <XCircle className="h-4 w-4 text-rose-500" />
                      Stop Loss Hit
                    </Button>
                    <Button
                      variant={selectedOutcome === 'tp1_hit' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => handleQuickOutcome('tp1_hit')}
                      className="gap-1"
                      data-testid="button-outcome-tp1"
                    >
                      <Target className="h-4 w-4 text-emerald-500" />
                      TP1 Hit
                    </Button>
                    {alert.takeProfit2 && (
                      <Button
                        variant={selectedOutcome === 'tp2_hit' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => handleQuickOutcome('tp2_hit')}
                        className="gap-1"
                        data-testid="button-outcome-tp2"
                      >
                        <Target className="h-4 w-4 text-emerald-500" />
                        TP2 Hit
                      </Button>
                    )}
                    {alert.takeProfit3 && (
                      <Button
                        variant={selectedOutcome === 'tp3_hit' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => handleQuickOutcome('tp3_hit')}
                        className="gap-1"
                        data-testid="button-outcome-tp3"
                      >
                        <Target className="h-4 w-4 text-emerald-500" />
                        TP3 Hit
                      </Button>
                    )}
                    <Button
                      variant={selectedOutcome === 'manual_exit' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => handleQuickOutcome('manual_exit')}
                      className="gap-1"
                      data-testid="button-outcome-manual"
                    >
                      Manual Exit
                    </Button>
                    <Button
                      variant={selectedOutcome === 'expired' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => handleQuickOutcome('expired')}
                      className="gap-1"
                      data-testid="button-outcome-expired"
                    >
                      Expired
                    </Button>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="exitPrice">Exit Price (optional)</Label>
                    <Input
                      id="exitPrice"
                      type="number"
                      step="0.01"
                      placeholder="Enter exit price"
                      value={exitPrice}
                      onChange={(e) => setExitPrice(e.target.value)}
                      data-testid="input-exit-price"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notes">Notes (optional)</Label>
                    <Textarea
                      id="notes"
                      placeholder="Add any notes about this trade..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      data-testid="input-notes"
                    />
                  </div>

                  <Button
                    onClick={handleSubmitOutcome}
                    disabled={!selectedOutcome || outcomeMutation.isPending}
                    className="w-full"
                    data-testid="button-submit-outcome"
                  >
                    {outcomeMutation.isPending ? "Saving..." : "Save Outcome"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </CardFooter>
      )}
    </Card>
  );
}
