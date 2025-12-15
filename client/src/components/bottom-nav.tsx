import { useLocation, Link } from "wouter";
import { Bell, ListChecks, History } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import type { TradeAlert, WatchlistItem } from "@shared/schema";

const navItems = [
  { title: "Alerts", url: "/", icon: Bell },
  { title: "Watchlist", url: "/watchlist", icon: ListChecks },
  { title: "History", url: "/history", icon: History },
];

export function BottomNav() {
  const [location] = useLocation();

  const { data: alerts = [] } = useQuery<TradeAlert[]>({
    queryKey: ['/api/alerts'],
  });

  const { data: watchlist = [] } = useQuery<WatchlistItem[]>({
    queryKey: ['/api/watchlist'],
  });

  const activeAlerts = alerts.filter((a) => a.status === 'active').length;

  const getBadgeCount = (url: string) => {
    if (url === "/" && activeAlerts > 0) return activeAlerts;
    if (url === "/watchlist" && watchlist.length > 0) return watchlist.length;
    return null;
  };

  return (
    <nav className="flex items-center justify-around border-t bg-background h-16 shrink-0 sticky bottom-0 z-50" data-testid="bottom-nav">
      {navItems.map((item) => {
        const isActive = location === item.url;
        const badgeCount = getBadgeCount(item.url);

        return (
          <Link
            key={item.title}
            href={item.url}
            className={`flex flex-col items-center justify-center gap-1 w-20 h-14 rounded-md transition-colors ${
              isActive
                ? "text-primary"
                : "text-muted-foreground"
            }`}
            data-testid={`nav-${item.title.toLowerCase()}`}
          >
            <div className="relative h-5 w-5">
              <item.icon className="h-5 w-5" />
              {badgeCount !== null && (
                <span className="absolute -top-1.5 -right-2.5 flex items-center justify-center min-w-[16px] h-4 px-1 text-[10px] font-medium bg-primary text-primary-foreground rounded-full">
                  {badgeCount > 99 ? "99+" : badgeCount}
                </span>
              )}
            </div>
            <span className="text-[10px] font-medium whitespace-nowrap">{item.title}</span>
          </Link>
        );
      })}
    </nav>
  );
}
