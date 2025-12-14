import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { TradeAlertCard } from "@/components/trade-alert-card";
import { NoHistoryState, LoadingState, SearchNoResultsState } from "@/components/empty-states";
import { History as HistoryIcon, Search, TrendingUp, TrendingDown } from "lucide-react";
import type { TradeAlert } from "@shared/schema";

export default function HistoryPage() {
  const [searchQuery, setSearchQuery] = useState("");

  const { data: alerts = [], isLoading } = useQuery<TradeAlert[]>({
    queryKey: ['/api/alerts/history'],
  });

  const filteredAlerts = alerts.filter((alert) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      alert.ticker.toLowerCase().includes(query) ||
      alert.ai1Rationale.toLowerCase().includes(query) ||
      alert.ai2Commentary.toLowerCase().includes(query)
    );
  });

  const closedAlerts = filteredAlerts.filter((a) => a.status === 'closed');
  const expiredAlerts = filteredAlerts.filter((a) => a.status === 'expired');
  const triggeredAlerts = filteredAlerts.filter((a) => a.status === 'triggered');

  return (
    <div className="flex-1 overflow-auto p-4 lg:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2" data-testid="text-history-title">
            <HistoryIcon className="h-6 w-6" />
            Alert History
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Review past trade setups and their outcomes
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <Badge variant="outline" className="gap-1.5 font-mono">
            <TrendingUp className="h-3 w-3 text-emerald-500" />
            {closedAlerts.length} Closed
          </Badge>
          <Badge variant="outline" className="gap-1.5 font-mono">
            <TrendingUp className="h-3 w-3 text-amber-500" />
            {triggeredAlerts.length} Triggered
          </Badge>
          <Badge variant="outline" className="gap-1.5 font-mono">
            <TrendingDown className="h-3 w-3 text-muted-foreground" />
            {expiredAlerts.length} Expired
          </Badge>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by ticker or keywords..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
          data-testid="input-search-history"
        />
      </div>

      {isLoading ? (
        <LoadingState message="Loading history..." />
      ) : alerts.length === 0 ? (
        <NoHistoryState />
      ) : filteredAlerts.length === 0 ? (
        <SearchNoResultsState query={searchQuery} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filteredAlerts.map((alert) => (
            <TradeAlertCard key={alert.id} alert={alert} />
          ))}
        </div>
      )}
    </div>
  );
}
