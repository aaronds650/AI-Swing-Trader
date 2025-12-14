import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, TrendingDown, Activity, Target, Brain, BarChart3 } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from "recharts";

interface AnalyticsData {
  summary: {
    totalTrades: number;
    wins: number;
    losses: number;
    winRate: number;
    avgPnL: number;
  };
  aiPerformance: Array<{
    ai: string;
    trades: number;
    wins: number;
    winRate: number;
    avgPnL: number;
  }>;
  indicatorPerformance: Array<{
    indicator: string;
    trades: number;
    wins: number;
    winRate: number;
    avgPnL: number;
  }>;
  outcomeDistribution: Array<{
    outcome: string;
    count: number;
  }>;
}

const CHART_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

export default function AnalyticsPage() {
  const { data: analytics, isLoading } = useQuery<AnalyticsData>({
    queryKey: ["/api/analytics"],
  });

  if (isLoading) {
    return (
      <ScrollArea className="flex-1">
        <div className="p-6 space-y-6">
          <div>
            <Skeleton className="h-8 w-48 mb-2" />
            <Skeleton className="h-4 w-64" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => (
              <Skeleton key={i} className="h-32" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Skeleton className="h-80" />
            <Skeleton className="h-80" />
          </div>
        </div>
      </ScrollArea>
    );
  }

  const hasData = analytics && analytics.summary.totalTrades > 0;

  return (
    <ScrollArea className="flex-1">
      <div className="p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2" data-testid="text-page-title">
            <BarChart3 className="h-6 w-6" />
            Performance Analytics
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Track AI accuracy, win rates, and indicator effectiveness
          </p>
        </div>

        {!hasData ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Activity className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="font-semibold text-lg mb-2">No Trade Data Yet</h3>
              <p className="text-muted-foreground text-sm max-w-md mx-auto">
                Log trade outcomes in the History page to see performance analytics. 
                Track which AI performs better and which indicators are most effective.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Total Trades
                  </CardTitle>
                  <Activity className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold" data-testid="text-total-trades">
                    {analytics.summary.totalTrades}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Closed trades with outcomes
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Win Rate
                  </CardTitle>
                  <Target className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold" data-testid="text-win-rate">
                    {analytics.summary.winRate}%
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {analytics.summary.wins}W / {analytics.summary.losses}L
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Avg P/L
                  </CardTitle>
                  {analytics.summary.avgPnL >= 0 ? (
                    <TrendingUp className="h-4 w-4 text-green-500" />
                  ) : (
                    <TrendingDown className="h-4 w-4 text-red-500" />
                  )}
                </CardHeader>
                <CardContent>
                  <div 
                    className={`text-2xl font-bold ${analytics.summary.avgPnL >= 0 ? 'text-green-500' : 'text-red-500'}`}
                    data-testid="text-avg-pnl"
                  >
                    {analytics.summary.avgPnL >= 0 ? '+' : ''}{analytics.summary.avgPnL}%
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Average profit/loss per trade
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Best AI
                  </CardTitle>
                  <Brain className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  {analytics.aiPerformance.length > 0 && (
                    <>
                      <div className="text-2xl font-bold" data-testid="text-best-ai">
                        {analytics.aiPerformance.sort((a, b) => b.winRate - a.winRate)[0]?.ai || '-'}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Highest win rate AI
                      </p>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">AI Performance Comparison</CardTitle>
                  <CardDescription>Win rate by originating AI</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.aiPerformance} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                        <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
                        <YAxis type="category" dataKey="ai" width={60} />
                        <Tooltip 
                          formatter={(value: number) => [`${value.toFixed(1)}%`, 'Win Rate']}
                          contentStyle={{ 
                            backgroundColor: 'hsl(var(--card))',
                            border: '1px solid hsl(var(--border))',
                            borderRadius: '6px'
                          }}
                        />
                        <Bar dataKey="winRate" fill="hsl(var(--chart-1))" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-4 space-y-2">
                    {analytics.aiPerformance.map((ai) => (
                      <div key={ai.ai} className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">{ai.ai}</span>
                        <div className="flex items-center gap-3">
                          <span>{ai.trades} trades</span>
                          <Badge variant={ai.avgPnL >= 0 ? "default" : "destructive"}>
                            {ai.avgPnL >= 0 ? '+' : ''}{ai.avgPnL.toFixed(2)}% avg
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Outcome Distribution</CardTitle>
                  <CardDescription>How trades were closed</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analytics.outcomeDistribution}
                          dataKey="count"
                          nameKey="outcome"
                          cx="50%"
                          cy="50%"
                          outerRadius={80}
                          label={({ outcome, percent }) => `${outcome} (${(percent * 100).toFixed(0)}%)`}
                          labelLine={false}
                        >
                          {analytics.outcomeDistribution.map((_, index) => (
                            <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: 'hsl(var(--card))',
                            border: '1px solid hsl(var(--border))',
                            borderRadius: '6px'
                          }}
                        />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>

            {analytics.indicatorPerformance.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Indicator Effectiveness</CardTitle>
                  <CardDescription>Performance metrics by technical indicator</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left py-2 px-3 font-medium">Indicator</th>
                          <th className="text-right py-2 px-3 font-medium">Trades</th>
                          <th className="text-right py-2 px-3 font-medium">Win Rate</th>
                          <th className="text-right py-2 px-3 font-medium">Avg P/L</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analytics.indicatorPerformance.slice(0, 10).map((ind) => (
                          <tr key={ind.indicator} className="border-b last:border-0" data-testid={`row-indicator-${ind.indicator}`}>
                            <td className="py-2 px-3 font-medium">{ind.indicator}</td>
                            <td className="text-right py-2 px-3 text-muted-foreground">{ind.trades}</td>
                            <td className="text-right py-2 px-3">
                              <Badge variant={ind.winRate >= 50 ? "default" : "secondary"}>
                                {ind.winRate.toFixed(1)}%
                              </Badge>
                            </td>
                            <td className={`text-right py-2 px-3 ${ind.avgPnL >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                              {ind.avgPnL >= 0 ? '+' : ''}{ind.avgPnL.toFixed(2)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </ScrollArea>
  );
}
