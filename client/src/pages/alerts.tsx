import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { TradeAlertCard } from "@/components/trade-alert-card";
import { AlertFiltersBar } from "@/components/alert-filters";
import { NoAlertsState, LoadingState, ScanningState } from "@/components/empty-states";
import type { TradeAlert, ScanStatusDisplay, AlertFilters } from "@shared/schema";

export default function AlertsPage() {
  const [filters, setFilters] = useState<AlertFilters>({
    direction: 'all',
    timeframe: 'all',
    agreement: 'all',
    originatingAI: 'all',
  });

  const { data: alerts = [], isLoading: alertsLoading } = useQuery<TradeAlert[]>({
    queryKey: ['/api/alerts'],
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

  const clearFilters = () => {
    setFilters({
      direction: 'all',
      timeframe: 'all',
      agreement: 'all',
      originatingAI: 'all',
    });
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="px-4 pt-4 pb-2 space-y-3">
        <h1 className="text-lg font-semibold" data-testid="text-alerts-title">
          Active Alerts
        </h1>
        <AlertFiltersBar 
          filters={filters} 
          onFilterChange={setFilters}
          onClear={clearFilters}
        />
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-4">
        {scanStatus?.isScanning ? (
          <ScanningState />
        ) : alertsLoading ? (
          <LoadingState message="Loading alerts..." />
        ) : activeAlerts.length === 0 ? (
          <NoAlertsState />
        ) : (
          <div className="space-y-3">
            {activeAlerts.map((alert) => (
              <TradeAlertCard key={alert.id} alert={alert} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
