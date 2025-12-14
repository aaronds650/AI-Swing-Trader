import { Badge } from "@/components/ui/badge";

interface IndicatorChipProps {
  indicator: string;
}

export function IndicatorChip({ indicator }: IndicatorChipProps) {
  return (
    <Badge
      variant="secondary"
      className="text-[10px] font-mono uppercase tracking-wide px-1.5 py-0"
      data-testid={`chip-indicator-${indicator.toLowerCase().replace(/\s+/g, '-')}`}
    >
      {indicator}
    </Badge>
  );
}

interface TimeframeBadgeProps {
  timeframe: string;
}

export function TimeframeBadge({ timeframe }: TimeframeBadgeProps) {
  const label = timeframe === "daily" ? "D" : timeframe === "4h" ? "4H" : timeframe === "1h" ? "1H" : timeframe.toUpperCase();
  
  return (
    <Badge
      variant="outline"
      className="text-[10px] font-mono font-semibold bg-primary/5 border-primary/20 text-primary px-1.5 py-0"
      data-testid={`badge-timeframe-${timeframe}`}
    >
      {label}
    </Badge>
  );
}
