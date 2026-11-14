"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@my-better-t-app/ui/components/button";
import { ActivitySummaryCards } from "@/components/activity-summary-cards";
import { ActivityFeed } from "@/components/activity-feed";
import { ActivityFilters } from "@/components/activity-filters";
import {
  getActivityLogs,
  getActivitySummary,
  type ActivityFilters as ActivityFiltersType,
} from "@/app/actions/activity";
import type { ActivityLog } from "@/lib/activity-utils";
import { getTeacherSession } from "@/app/actions/auth";
import { Activity, ArrowLeft } from "lucide-react";
import { toast } from "sonner";

const ACTIVITIES_PER_PAGE = 20;

export default function ActivityPage() {
  const router = useRouter();
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof getActivitySummary>> | null>(null);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [filters, setFilters] = useState<ActivityFiltersType>({ limit: ACTIVITIES_PER_PAGE });

  const hasActiveFilters = Boolean(
    filters.eventTypes?.length ||
      filters.userRoles?.length ||
      filters.grades?.length ||
      filters.streams?.length ||
      filters.userId
  );

  useEffect(() => {
    getTeacherSession().then((teacher) => {
      if (!teacher) {
        router.push("/teacher");
      }
    });
  }, [router]);

  const loadSummary = useCallback(async () => {
    try {
      const data = await getActivitySummary();
      setSummary(data);
    } catch {
      toast.error("Failed to load activity summary");
    }
  }, []);

  const loadActivities = useCallback(async (isLoadMore = false) => {
    if (isLoadMore) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }

    try {
      const data = await getActivityLogs({
        ...filters,
        limit: ACTIVITIES_PER_PAGE,
        offset: isLoadMore ? activities.length : 0,
      });

      if (isLoadMore) {
        setActivities((prev) => [...prev, ...data]);
      } else {
        setActivities(data);
      }

      setHasMore(data.length === ACTIVITIES_PER_PAGE);
    } catch {
      toast.error("Failed to load activities");
    } finally {
      if (isLoadMore) {
        setLoadingMore(false);
      } else {
        setLoading(false);
      }
    }
  }, [filters, activities.length]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    loadActivities(false);
  }, [loadActivities]);

  function handleRefresh() {
    loadSummary();
    loadActivities(false);
  }

  function handleLoadMore() {
    loadActivities(true);
  }

  function handleFiltersChange(newFilters: ActivityFiltersType) {
    setFilters({ ...newFilters, limit: ACTIVITIES_PER_PAGE });
  }

  function handleClearFilters() {
    setFilters({ limit: ACTIVITIES_PER_PAGE });
  }

  return (
    <div className="container mx-auto max-w-6xl px-4 py-4">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.push("/teacher/dashboard")} className="min-h-[44px]">
            <ArrowLeft className="size-4 mr-2" />
            Back to Dashboard
          </Button>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Activity className="size-6" />
              Activity Feed
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Monitor all system activity in real-time
            </p>
          </div>
        </div>
      </div>

      <div className="mb-6">
        <ActivitySummaryCards summary={summary} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1">
          <ActivityFilters
            filters={filters}
            onFiltersChange={handleFiltersChange}
            hasActiveFilters={hasActiveFilters}
            onClearFilters={handleClearFilters}
          />
        </div>

        <div className="lg:col-span-3">
          <ActivityFeed
            activities={activities}
            loading={loading}
            onRefresh={handleRefresh}
            hasMore={hasMore}
            onLoadMore={handleLoadMore}
          />
        </div>
      </div>
    </div>
  );
}