import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { TradeAlertCard } from "@/components/trade-alert-card";
import { NoHistoryState, LoadingState, SearchNoResultsState } from "@/components/empty-states";
import { Search } from "lucide-react";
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

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="px-4 pt-4 pb-2 space-y-3">
        <h1 className="text-lg font-semibold" data-testid="text-history-title">
          History
        </h1>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search ticker or keywords..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search-history"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-4">
        {isLoading ? (
          <LoadingState message="Loading history..." />
        ) : alerts.length === 0 ? (
          <NoHistoryState />
        ) : filteredAlerts.length === 0 ? (
          <SearchNoResultsState query={searchQuery} />
        ) : (
          <div className="space-y-3">
            {filteredAlerts.map((alert) => (
              <TradeAlertCard key={alert.id} alert={alert} compact />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
