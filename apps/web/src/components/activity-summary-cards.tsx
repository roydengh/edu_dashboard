import { Card, CardContent } from "@my-better-t-app/ui/components/card";
import { Upload, Download, Users, Activity } from "lucide-react";

interface ActivitySummary {
  submissions: {
    today: number;
    week: number;
    month: number;
  };
  downloads: {
    today: number;
    week: number;
    month: number;
  };
  uploads: {
    today: number;
    week: number;
    month: number;
  };
  activeStudentsToday: number;
  totalActivities: number;
}

interface ActivitySummaryCardsProps {
  summary: ActivitySummary | null;
}

export function ActivitySummaryCards({ summary }: ActivitySummaryCardsProps) {
  if (!summary) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardContent className="p-6">
              <div className="animate-pulse">
                <div className="h-4 w-24 bg-muted rounded mb-2" />
                <div className="h-8 w-16 bg-muted rounded" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const cards = [
    {
      title: "Submissions Today",
      value: summary.submissions.today,
      icon: Upload,
      color: "text-green-500",
      bgColor: "bg-green-50 dark:bg-green-950/20",
      trend: summary.submissions.week > 0 ? `+${summary.submissions.week} this week` : "No activity",
    },
    {
      title: "Downloads Today",
      value: summary.downloads.today,
      icon: Download,
      color: "text-blue-500",
      bgColor: "bg-blue-50 dark:bg-blue-950/20",
      trend: summary.downloads.week > 0 ? `+${summary.downloads.week} this week` : "No activity",
    },
    {
      title: "Active Students",
      value: summary.activeStudentsToday,
      icon: Users,
      color: "text-purple-500",
      bgColor: "bg-purple-50 dark:bg-purple-950/20",
      trend: "Today",
    },
    {
      title: "Total Activities",
      value: summary.totalActivities,
      icon: Activity,
      color: "text-amber-500",
      bgColor: "bg-amber-50 dark:bg-amber-950/20",
      trend: "All time",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Card key={card.title}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-muted-foreground">{card.title}</span>
                <div className={`flex items-center justify-center w-8 h-8 rounded-full ${card.bgColor}`}>
                  <Icon className={`size-4 ${card.color}`} />
                </div>
              </div>
              <div className="text-2xl font-bold">{card.value}</div>
              <div className="text-xs text-muted-foreground mt-1">{card.trend}</div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}