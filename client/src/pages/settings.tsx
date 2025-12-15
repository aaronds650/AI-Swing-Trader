import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Settings as SettingsIcon, Bell, Clock, Bot, Activity, Mail, Loader2, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { NotificationSettings } from "@shared/schema";

export default function SettingsPage() {
  const { toast } = useToast();
  
  const { data: settings, isLoading } = useQuery<NotificationSettings>({
    queryKey: ["/api/notification-settings"],
  });

  const [email, setEmail] = useState("");
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [highConfidenceOnly, setHighConfidenceOnly] = useState(true);
  const [includeWatchlistReady, setIncludeWatchlistReady] = useState(false);

  useEffect(() => {
    if (settings) {
      setEmail(settings.email || "");
      setEmailEnabled(settings.emailEnabled);
      setHighConfidenceOnly(settings.highConfidenceOnly);
      setIncludeWatchlistReady(settings.includeWatchlistReady);
    }
  }, [settings]);

  const updateSettings = useMutation({
    mutationFn: async (data: { email: string | null; emailEnabled: boolean; highConfidenceOnly: boolean; includeWatchlistReady: boolean }) => {
      return apiRequest("POST", "/api/notification-settings", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notification-settings"] });
      toast({
        title: "Settings saved",
        description: "Your notification preferences have been updated.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save settings. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    updateSettings.mutate({
      email: email.trim() || null,
      emailEnabled,
      highConfidenceOnly,
      includeWatchlistReady,
    });
  };

  const hasChanges = settings && (
    (settings.email || "") !== email ||
    settings.emailEnabled !== emailEnabled ||
    settings.highConfidenceOnly !== highConfidenceOnly ||
    settings.includeWatchlistReady !== includeWatchlistReady
  );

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
              <Mail className="h-4 w-4" />
              Email Notifications
            </CardTitle>
            <CardDescription>
              Receive email alerts when high-confidence trade setups are identified
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isLoading ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    data-testid="input-email"
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="email-enabled">Enable Email Alerts</Label>
                    <p className="text-xs text-muted-foreground">Send email notifications for new trade setups</p>
                  </div>
                  <Switch
                    id="email-enabled"
                    checked={emailEnabled}
                    onCheckedChange={setEmailEnabled}
                    data-testid="switch-email-enabled"
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="high-confidence-only">High Confidence Only</Label>
                    <p className="text-xs text-muted-foreground">Only send alerts for high-confidence setups</p>
                  </div>
                  <Switch
                    id="high-confidence-only"
                    checked={highConfidenceOnly}
                    onCheckedChange={setHighConfidenceOnly}
                    disabled={!emailEnabled}
                    data-testid="switch-high-confidence"
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="watchlist-ready">Watchlist Ready Alerts</Label>
                    <p className="text-xs text-muted-foreground">Include alerts when watchlist items become trade-ready</p>
                  </div>
                  <Switch
                    id="watchlist-ready"
                    checked={includeWatchlistReady}
                    onCheckedChange={setIncludeWatchlistReady}
                    disabled={!emailEnabled}
                    data-testid="switch-watchlist-ready"
                  />
                </div>
                <div className="pt-2">
                  <Button
                    onClick={handleSave}
                    disabled={!hasChanges || updateSettings.isPending}
                    data-testid="button-save-notifications"
                  >
                    {updateSettings.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Check className="h-4 w-4 mr-2" />
                    )}
                    Save Notification Settings
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>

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
              Push Notifications
            </CardTitle>
            <CardDescription>
              Browser push notifications coming in Phase 2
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
                <Label htmlFor="push-watchlist-ready">Watchlist Ready</Label>
                <p className="text-xs text-muted-foreground">Notify when watchlist item becomes trade-ready</p>
              </div>
              <Switch id="push-watchlist-ready" disabled />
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
