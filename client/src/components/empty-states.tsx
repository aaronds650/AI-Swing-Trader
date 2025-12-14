import { Card, CardContent } from "@/components/ui/card";
import { 
  TrendingUp, 
  ListChecks, 
  Clock, 
  Search,
  AlertCircle,
  RefreshCw
} from "lucide-react";

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        {icon && (
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            {icon}
          </div>
        )}
        <h3 className="mb-2 font-semibold text-foreground">{title}</h3>
        <p className="mb-4 max-w-sm text-sm text-muted-foreground">{description}</p>
        {action}
      </CardContent>
    </Card>
  );
}

export function NoAlertsState() {
  return (
    <EmptyState
      icon={<TrendingUp className="h-6 w-6 text-muted-foreground" />}
      title="No Active Alerts"
      description="The dual-AI system hasn't identified any high-confidence setups yet. The next scan will search for opportunities."
    />
  );
}

export function NoWatchlistState() {
  return (
    <EmptyState
      icon={<ListChecks className="h-6 w-6 text-muted-foreground" />}
      title="Watchlist Empty"
      description="No setups are currently forming. The AI will add promising candidates as they develop."
    />
  );
}

export function NoHistoryState() {
  return (
    <EmptyState
      icon={<Clock className="h-6 w-6 text-muted-foreground" />}
      title="No History Yet"
      description="Past alerts will appear here once the system starts generating trade setups."
    />
  );
}

export function SearchNoResultsState({ query }: { query: string }) {
  return (
    <EmptyState
      icon={<Search className="h-6 w-6 text-muted-foreground" />}
      title="No Results Found"
      description={`No alerts match "${query}". Try a different search term or clear your filters.`}
    />
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <EmptyState
      icon={<AlertCircle className="h-6 w-6 text-destructive" />}
      title="Something Went Wrong"
      description={message}
      action={
        onRetry && (
          <button
            onClick={onRetry}
            className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
            data-testid="button-retry"
          >
            <RefreshCw className="h-4 w-4" />
            Try Again
          </button>
        )
      }
    />
  );
}

export function LoadingState({ message = "Loading..." }: { message?: string }) {
  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col items-center justify-center py-12">
        <RefreshCw className="h-8 w-8 animate-spin text-primary mb-4" />
        <p className="text-sm text-muted-foreground">{message}</p>
      </CardContent>
    </Card>
  );
}

export function ScanningState() {
  return (
    <Card className="border-primary/20 bg-primary/5">
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <RefreshCw className="h-6 w-6 animate-spin text-primary" />
        </div>
        <h3 className="mb-2 font-semibold text-foreground">Scanning Markets</h3>
        <p className="max-w-sm text-sm text-muted-foreground">
          Both OpenAI and Grok are analyzing the S&P 500 and NASDAQ 100 for high-confidence swing trade setups...
        </p>
      </CardContent>
    </Card>
  );
}
