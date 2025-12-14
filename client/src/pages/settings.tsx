import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Settings as SettingsIcon, Bell, Clock, Bot, Activity } from "lucide-react";

export default function SettingsPage() {
  return (
    <div className="flex-1 overflow-auto p-4 lg:p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2" data-testid="text-settings-title">
          <SettingsIcon className="h-6 w-6" />
          Settings
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Configure your trading assistant preferences
        </p>
      </div>

      <div className="grid gap-6 max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="h-4 w-4" />
              Scan Schedule
            </CardTitle>
            <CardDescription>
              Market scanning occurs during regular trading hours (9:30 AM - 4:00 PM ET)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3">
              <div className="flex items-center justify-between py-2">
                <div>
                  <p className="font-medium text-sm">Morning Scan</p>
                  <p className="text-xs text-muted-foreground">Full universe scan</p>
                </div>
                <Badge variant="outline" className="font-mono">10:30 AM ET</Badge>
              </div>
              <Separator />
              <div className="flex items-center justify-between py-2">
                <div>
                  <p className="font-medium text-sm">Midday Scan</p>
                  <p className="text-xs text-muted-foreground">Full universe scan</p>
                </div>
                <Badge variant="outline" className="font-mono">1:00 PM ET</Badge>
              </div>
              <Separator />
              <div className="flex items-center justify-between py-2">
                <div>
                  <p className="font-medium text-sm">Afternoon Scan</p>
                  <p className="text-xs text-muted-foreground">Full universe scan</p>
                </div>
                <Badge variant="outline" className="font-mono">3:30 PM ET</Badge>
              </div>
              <Separator />
              <div className="flex items-center justify-between py-2">
                <div>
                  <p className="font-medium text-sm">Watchlist Scans</p>
                  <p className="text-xs text-muted-foreground">Forming setups only</p>
                </div>
                <Badge variant="outline" className="font-mono">Every 60 min</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bot className="h-4 w-4" />
              AI Configuration
            </CardTitle>
            <CardDescription>
              Dual-AI system using OpenAI and Grok for independent analysis
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Technical Indicators</Label>
                <p className="text-xs text-muted-foreground">Primary: Ichimoku Cloud, EMAs</p>
              </div>
              <Badge variant="secondary">Default</Badge>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Default Timeframe</Label>
                <p className="text-xs text-muted-foreground">AI may use 4H or 1H for strong setups</p>
              </div>
              <Badge variant="secondary">Daily</Badge>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Peer Review Mode</Label>
                <p className="text-xs text-muted-foreground">AI #2 always reviews AI #1's setups</p>
              </div>
              <Badge variant="secondary">Always On</Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bell className="h-4 w-4" />
              Notifications
            </CardTitle>
            <CardDescription>
              Push notifications coming in Phase 2
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="new-alerts">New Alert Notifications</Label>
                <p className="text-xs text-muted-foreground">Get notified when new setups are found</p>
              </div>
              <Switch id="new-alerts" disabled />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="watchlist-ready">Watchlist Ready</Label>
                <p className="text-xs text-muted-foreground">Notify when watchlist item becomes trade-ready</p>
              </div>
              <Switch id="watchlist-ready" disabled />
            </div>
            <p className="text-xs text-muted-foreground pt-2">
              Push notifications will be available in a future update
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4" />
              Alert Limits
            </CardTitle>
            <CardDescription>
              Controls to prevent alert fatigue
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Maximum Daily Alerts</Label>
                <p className="text-xs text-muted-foreground">Only the strongest setups are shown</p>
              </div>
              <Badge variant="outline" className="font-mono">~5/day</Badge>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Duplicate Suppression</Label>
                <p className="text-xs text-muted-foreground">Re-alert only if setup materially changes</p>
              </div>
              <Badge variant="secondary">Enabled</Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
