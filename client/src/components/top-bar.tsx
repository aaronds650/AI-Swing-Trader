import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, Activity, RefreshCw, AlertCircle, CheckCircle2 } from "lucide-react";
import type { ScanStatusDisplay } from "@shared/schema";

export function TopBar() {
  const { data: scanStatus } = useQuery<ScanStatusDisplay>({
    queryKey: ['/api/scan-status'],
    refetchInterval: 5000,
  });

  const getStatusIndicator = () => {
    if (scanStatus?.isScanning) {
      return (
        <Badge variant="outline" className="gap-1.5 text-xs border-primary/30 bg-primary/10 text-primary">
          <RefreshCw className="h-3 w-3 animate-spin" />
          Scanning
        </Badge>
      );
    }
    if (scanStatus?.lastScanTime) {
      return (
        <Badge variant="outline" className="gap-1.5 text-xs border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
          <CheckCircle2 className="h-3 w-3" />
          Running
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="gap-1.5 text-xs border-muted-foreground/30 text-muted-foreground">
        <Activity className="h-3 w-3" />
        Idle
      </Badge>
    );
  };

  const formatLastScan = () => {
    if (!scanStatus?.lastScanTime) return null;
    const lastScan = new Date(scanStatus.lastScanTime);
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(lastScan);
  };

  return (
    <header className="flex items-center justify-between gap-4 px-4 py-3 border-b bg-background sticky top-0 z-50" data-testid="top-bar">
      <div className="flex items-center gap-2">
        <div className="flex items-center justify-center h-8 w-8 rounded-md bg-primary text-primary-foreground">
          <TrendingUp className="h-4 w-4" />
        </div>
        <span className="font-semibold text-base">SwingAI</span>
      </div>

      <div className="flex items-center gap-3">
        {getStatusIndicator()}
        {formatLastScan() && (
          <span className="text-xs text-muted-foreground font-mono hidden sm:block" data-testid="text-last-scan">
            Last: {formatLastScan()}
          </span>
        )}
      </div>
    </header>
  );
}
