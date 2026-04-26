import { Button } from "@my-better-t-app/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@my-better-t-app/ui/components/card";
import { ActivityEventItem } from "./activity-event-item";
import { RefreshCw, Activity } from "lucide-react";
import type { ActivityLog } from "@/lib/activity-utils";

interface ActivityFeedProps {
  activities: ActivityLog[];
  loading: boolean;
  onRefresh: () => void;
  hasMore?: boolean;
  onLoadMore?: () => void;
}

export function ActivityFeed({ activities, loading, onRefresh, hasMore, onLoadMore }: ActivityFeedProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Activity className="size-4" />
            Activity Feed
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={onRefresh}
            disabled={loading}
            className="h-7 text-xs"
          >
            <RefreshCw className={`size-3 mr-1 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {loading && activities.length === 0 ? (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center gap-3 p-3 animate-pulse">
                <div className="w-10 h-10 rounded-full bg-muted" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-3/4 bg-muted rounded" />
                  <div className="h-3 w-1/2 bg-muted rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : activities.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <Activity className="size-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm font-medium mb-1">No activity yet</p>
            <p className="text-xs">Activity will appear here as students and teachers use the system.</p>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              {activities.map((activity) => (
                <ActivityEventItem key={activity.id} activity={activity} />
              ))}
            </div>
            {hasMore && onLoadMore && (
              <div className="mt-4 text-center">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onLoadMore}
                  disabled={loading}
                  className="min-h-[44px]"
                >
                  {loading ? "Loading..." : "Load More"}
                </Button>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}