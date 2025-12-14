import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { WatchlistItemCard } from "@/components/watchlist-item-card";
import { NoWatchlistState, LoadingState } from "@/components/empty-states";
import { ListChecks, Zap, Clock, TrendingUp, TrendingDown } from "lucide-react";
import type { WatchlistItem } from "@shared/schema";

export default function WatchlistPage() {
  const { data: watchlist = [], isLoading } = useQuery<WatchlistItem[]>({
    queryKey: ['/api/watchlist'],
  });

  const closeToTrigger = watchlist.filter((w) => w.proximityToTrigger === 'close');
  const forming = watchlist.filter((w) => w.proximityToTrigger !== 'close');
  const longCount = watchlist.filter((w) => w.direction === 'long').length;
  const shortCount = watchlist.filter((w) => w.direction === 'short').length;

  return (
    <div className="flex-1 overflow-auto p-4 lg:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2" data-testid="text-watchlist-title">
            <ListChecks className="h-6 w-6" />
            Watchlist
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Setups being monitored as they develop toward trade-ready status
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

      {isLoading ? (
        <LoadingState message="Loading watchlist..." />
      ) : watchlist.length === 0 ? (
        <NoWatchlistState />
      ) : (
        <div className="space-y-6">
          {closeToTrigger.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-4">
                <Zap className="h-4 w-4 text-amber-500" />
                <h2 className="font-semibold">Close to Triggering</h2>
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  {closeToTrigger.length}
                </Badge>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {closeToTrigger.map((item) => (
                  <WatchlistItemCard key={item.id} item={item} />
                ))}
              </div>
            </section>
          )}

          {forming.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-4">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <h2 className="font-semibold">Still Forming</h2>
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                  {forming.length}
                </Badge>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {forming.map((item) => (
                  <WatchlistItemCard key={item.id} item={item} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
