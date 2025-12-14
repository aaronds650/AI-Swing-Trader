import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Clock, RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import type { ScanStatusDisplay } from "@shared/schema";

interface ScanStatusIndicatorProps {
  status: ScanStatusDisplay;
}

export function ScanStatusIndicator({ status }: ScanStatusIndicatorProps) {
  const [countdown, setCountdown] = useState("");

  useEffect(() => {
    if (!status.nextScanTime) return;

    const updateCountdown = () => {
      const now = new Date();
      const next = new Date(status.nextScanTime!);
      const diff = next.getTime() - now.getTime();

      if (diff <= 0) {
        setCountdown("Starting...");
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      if (hours > 0) {
        setCountdown(`${hours}h ${minutes}m`);
      } else if (minutes > 0) {
        setCountdown(`${minutes}m ${seconds}s`);
      } else {
        setCountdown(`${seconds}s`);
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [status.nextScanTime]);

  if (status.isScanning) {
    return (
      <div className="space-y-2" data-testid="scan-status-scanning">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 animate-spin text-primary" />
            <span className="text-sm font-medium">
              {status.scanType === "full_universe" ? "Full Market Scan" : "Watchlist Scan"}
            </span>
          </div>
          <Badge variant="secondary" className="font-mono text-xs">
            {status.tickersScanned}/{status.totalTickers}
          </Badge>
        </div>
        <Progress value={status.progress} className="h-1.5" />
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-4" data-testid="scan-status-idle">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Clock className="h-4 w-4" />
        <span className="text-sm">Next scan in</span>
      </div>
      <Badge variant="outline" className="font-mono text-xs gap-1">
        <span className="text-primary font-semibold">{countdown || "--:--"}</span>
      </Badge>
    </div>
  );
}

interface ScanHistoryItemProps {
  time: Date;
  type: "full_universe" | "watchlist_only";
  alertsGenerated: number;
  success: boolean;
}

export function ScanHistoryItem({ time, type, alertsGenerated, success }: ScanHistoryItemProps) {
  const formatTime = (date: Date) => {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(date);
  };

  return (
    <div className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
      <div className="flex items-center gap-2">
        {success ? (
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
        ) : (
          <AlertCircle className="h-3.5 w-3.5 text-rose-500" />
        )}
        <span className="text-xs text-muted-foreground">
          {type === "full_universe" ? "Full" : "Watchlist"}
        </span>
      </div>
      <div className="flex items-center gap-3">
        {alertsGenerated > 0 && (
          <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
            +{alertsGenerated}
          </Badge>
        )}
        <span className="text-xs font-mono text-muted-foreground">{formatTime(time)}</span>
      </div>
    </div>
  );
}
