import { useQuery } from "@tanstack/react-query";
import { WatchlistItemCard } from "@/components/watchlist-item-card";
import { NoWatchlistState, LoadingState } from "@/components/empty-states";
import type { WatchlistItem } from "@shared/schema";

export default function WatchlistPage() {
  const { data: watchlist = [], isLoading } = useQuery<WatchlistItem[]>({
    queryKey: ['/api/watchlist'],
  });

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="px-4 pt-4 pb-2">
        <h1 className="text-lg font-semibold" data-testid="text-watchlist-title">
          Watchlist
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Setups being monitored as they develop
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-4">
        {isLoading ? (
          <LoadingState message="Loading watchlist..." />
        ) : watchlist.length === 0 ? (
          <NoWatchlistState />
        ) : (
          <div className="space-y-3">
            {watchlist.map((item) => (
              <WatchlistItemCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
