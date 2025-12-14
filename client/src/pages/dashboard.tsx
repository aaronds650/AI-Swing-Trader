import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TradeAlertCard } from "@/components/trade-alert-card";
import { WatchlistItemCard } from "@/components/watchlist-item-card";
import { ScanStatusIndicator, ScanHistoryItem } from "@/components/scan-status-indicator";
import { AlertFiltersBar } from "@/components/alert-filters";
import { NoAlertsState, NoWatchlistState, LoadingState, ScanningState } from "@/components/empty-states";
import { Activity, TrendingUp, TrendingDown, ListChecks, BarChart3 } from "lucide-react";
import type { TradeAlert, WatchlistItem, ScanStatusDisplay, AlertFilters } from "@shared/schema";

export default function Dashboard() {
  const [filters, setFilters] = useState<AlertFilters>({
    direction: 'all',
    timeframe: 'all',
    agreement: 'all',
    originatingAI: 'all',
  });

  const { data: alerts = [], isLoading: alertsLoading } = useQuery<TradeAlert[]>({
    queryKey: ['/api/alerts'],
  });

  const { data: watchlist = [], isLoading: watchlistLoading } = useQuery<WatchlistItem[]>({
    queryKey: ['/api/watchlist'],
  });

  const { data: scanStatus } = useQuery<ScanStatusDisplay>({
    queryKey: ['/api/scan-status'],
    refetchInterval: 5000,
  });

  const filteredAlerts = useMemo(() => {
    return alerts.filter((alert) => {
      if (filters.direction !== 'all' && alert.direction !== filters.direction) return false;
      if (filters.timeframe !== 'all' && alert.timeframe !== filters.timeframe) return false;
      if (filters.originatingAI !== 'all' && alert.originatingAI !== filters.originatingAI) return false;
      if (filters.agreement !== 'all' && alert.ai2Agreement !== filters.agreement) return false;
      return true;
    });
  }, [alerts, filters]);

  const activeAlerts = filteredAlerts.filter((a) => a.status === 'active');
  const longCount = activeAlerts.filter((a) => a.direction === 'long').length;
  const shortCount = activeAlerts.filter((a) => a.direction === 'short').length;

  const defaultScanStatus: ScanStatusDisplay = {
    isScanning: false,
    scanType: null,
    progress: 0,
    tickersScanned: 0,
    totalTickers: 0,
    nextScanTime: new Date(Date.now() + 3600000),
    lastScanTime: null,
  };

  const clearFilters = () => {
    setFilters({
      direction: 'all',
      timeframe: 'all',
      agreement: 'all',
      originatingAI: 'all',
    });
  };

  return (
    <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
      <div className="flex-1 overflow-auto p-4 lg:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight" data-testid="text-dashboard-title">
              Active Trade Setups
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              High-confidence opportunities identified by dual-AI analysis
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="gap-1.5 font-mono">
              <TrendingUp className="h-3 w-3 text-emerald-500" />
              {longCount} Long
            </Badge>
            <Badge variant="outline" className="gap-1.5 font-mono">
              <TrendingDown className="h-3 w-3 text-rose-500" />
              {shortCount} Short
            </Badge>
          </div>
        </div>

        <AlertFiltersBar 
          filters={filters} 
          onFilterChange={setFilters}
          onClear={clearFilters}
        />

        {scanStatus?.isScanning ? (
          <ScanningState />
        ) : alertsLoading ? (
          <LoadingState message="Loading alerts..." />
        ) : activeAlerts.length === 0 ? (
          <NoAlertsState />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {activeAlerts.map((alert) => (
              <TradeAlertCard key={alert.id} alert={alert} />
            ))}
          </div>
        )}
      </div>

      <div className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l bg-card/50">
        <div className="p-4 space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Activity className="h-4 w-4" />
                Scan Status
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScanStatusIndicator status={scanStatus || defaultScanStatus} />
            </CardContent>
          </Card>

          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium flex items-center gap-2">
                <ListChecks className="h-4 w-4" />
                Watchlist
              </h3>
              {watchlist.length > 0 && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                  {watchlist.length}
                </Badge>
              )}
            </div>

            {watchlistLoading ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                Loading...
              </div>
            ) : watchlist.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No forming setups
              </div>
            ) : (
              <ScrollArea className="h-[300px]">
                <div className="space-y-2 pr-3">
                  {watchlist.map((item) => (
                    <WatchlistItemCard key={item.id} item={item} />
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>

          <Separator />

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <BarChart3 className="h-4 w-4" />
                Today's Activity
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Scans Completed</span>
                <span className="font-mono font-medium">0</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Alerts Generated</span>
                <span className="font-mono font-medium">{alerts.length}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Watchlist Items</span>
                <span className="font-mono font-medium">{watchlist.length}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
