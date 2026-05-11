"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { Label } from "@my-better-t-app/ui/components/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@my-better-t-app/ui/components/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from "@my-better-t-app/ui/components/chart";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { BarChart3, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { getAnalyticsData } from "@/app/actions/performance";
import type {
  StudentPerformanceRow,
  SubjectClassAverage,
} from "@/app/actions/performance";
import {
  getStreams,
  type StreamWithSubjects,
} from "@/app/actions/streams";
import { Button } from "@my-better-t-app/ui/components/button";

const PASS_MARK = 50;

const DISTRIBUTION_RANGES = [
  { label: "0-49", min: 0, max: 49 },
  { label: "50-59", min: 50, max: 59 },
  { label: "60-69", min: 60, max: 69 },
  { label: "70-79", min: 70, max: 79 },
  { label: "80-89", min: 80, max: 89 },
  { label: "90-100", min: 90, max: 100 },
];

const subjectChartConfig = {
  average: {
    label: "Class Average",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

const passRateChartConfig = {
  pass: {
    label: "Pass",
    color: "var(--chart-2)",
  },
  fail: {
    label: "Fail",
    color: "var(--chart-4)",
  },
} satisfies ChartConfig;

const distributionChartConfig = {
  count: {
    label: "Students",
    color: "var(--chart-3)",
  },
} satisfies ChartConfig;

const rankingChartConfig = {
  average: {
    label: "Average",
    color: "var(--chart-5)",
  },
} satisfies ChartConfig;

const PASS_COLOR = "var(--chart-2)";
const FAIL_COLOR = "var(--chart-4)";

export default function AnalyticsPage() {
  const [streamsData, setStreamsData] = useState<StreamWithSubjects[]>([]);
  const [selectedGrade, setSelectedGrade] = useState<string>("10");
  const [selectedStream, setSelectedStream] = useState<string>("");
  const [selectedTerm, setSelectedTerm] = useState<string>("1");

  const [subjectAverages, setSubjectAverages] = useState<SubjectClassAverage[]>([]);
  const [students, setStudents] = useState<StudentPerformanceRow[]>([]);
  const [loading, setLoading] = useState(false);

  const loadStreams = useCallback(async () => {
    try {
      const data = await getStreams();
      setStreamsData(data);
      const gradeStreams = data.filter((s) => s.grade === "10");
      if (gradeStreams.length > 0) {
        setSelectedStream(gradeStreams[0].key);
      }
    } catch {
      toast.error("Failed to load streams");
    }
  }, []);

  useEffect(() => {
    loadStreams();
  }, [loadStreams]);

  const loadData = useCallback(async () => {
    if (!selectedGrade || !selectedStream || !selectedTerm) return;
    setLoading(true);
    try {
      const data = await getAnalyticsData(selectedGrade, selectedStream, selectedTerm);
      setSubjectAverages(data.subjectAverages);
      setStudents(data.students);
    } catch {
      toast.error("Failed to load analytics data");
    }
    setLoading(false);
  }, [selectedGrade, selectedStream, selectedTerm]);

  useEffect(() => {
    if (selectedStream) {
      loadData();
    }
  }, [loadData, selectedStream]);

  function handleGradeChange(grade: string) {
    setSelectedGrade(grade);
    const gradeStreams = streamsData.filter((s) => s.grade === grade);
    setSelectedStream(gradeStreams.length > 0 ? gradeStreams[0].key : "");
  }

  const subjectChartData = useMemo(
    () =>
      subjectAverages
        .filter((s) => s.classAverage !== null)
        .map((s) => ({
          subject: s.subjectName,
          average: s.classAverage!,
        })),
    [subjectAverages],
  );

  const passRateData = useMemo(() => {
    const withAverage = students.filter((s) => s.overallAverage !== null);
    const passCount = withAverage.filter((s) => s.overallAverage! >= PASS_MARK).length;
    const failCount = withAverage.length - passCount;
    return [
      { name: "Pass", value: passCount, fill: PASS_COLOR },
      { name: "Fail", value: failCount, fill: FAIL_COLOR },
    ];
  }, [students]);

  const distributionData = useMemo(() => {
    const withAverage = students.filter((s) => s.overallAverage !== null);
    return DISTRIBUTION_RANGES.map((range) => ({
      range: range.label,
      count: withAverage.filter(
        (s) => s.overallAverage! >= range.min && s.overallAverage! <= range.max,
      ).length,
    }));
  }, [students]);

  const rankingData = useMemo(
    () =>
      students
        .filter((s) => s.overallAverage !== null)
        .sort((a, b) => b.overallAverage! - a.overallAverage!)
        .slice(0, 20)
        .map((s) => ({
          student: s.studentUsername,
          average: s.overallAverage!,
        })),
    [students],
  );

  const gradeStreams = streamsData.filter((s) => s.grade === selectedGrade);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-muted-foreground">
          Performance analytics and visualizations by subject, pass rate, and student ranking.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={loadData}
          disabled={loading}
          className="min-h-[44px]"
        >
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <div className="grid gap-1.5">
          <Label className="text-xs">Grade</Label>
          <select
            value={selectedGrade}
            onChange={(e) => handleGradeChange(e.target.value)}
            className="flex h-10 rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="10">Grade 10</option>
            <option value="11">Grade 11</option>
            <option value="12">Grade 12</option>
          </select>
        </div>
        <div className="grid gap-1.5">
          <Label className="text-xs">Stream</Label>
          <select
            value={selectedStream}
            onChange={(e) => setSelectedStream(e.target.value)}
            className="flex h-10 rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">Select stream...</option>
            {gradeStreams.map((s) => (
              <option key={s.id} value={s.key}>
                Stream {s.key} &mdash; {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <Label className="text-xs">Term</Label>
          <select
            value={selectedTerm}
            onChange={(e) => setSelectedTerm(e.target.value)}
            className="flex h-10 rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="1">Term 1</option>
            <option value="2">Term 2</option>
            <option value="3">Term 3</option>
            <option value="4">Term 4</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-muted-foreground">
          <RefreshCw className="size-8 mx-auto mb-3 animate-spin opacity-50" />
          <p className="text-sm">Loading analytics data...</p>
        </div>
      ) : students.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <BarChart3 className="size-12 mx-auto mb-3 opacity-50" />
          <p className="text-sm font-medium mb-1">No analytics data found</p>
          <p className="text-xs">
            Upload performance data for Grade {selectedGrade}, Stream {selectedStream}, Term {selectedTerm} first.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Subject Averages</CardTitle>
              <CardDescription>Class average per subject</CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer config={subjectChartConfig} className="min-h-[300px] w-full">
                <BarChart data={subjectChartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="subject" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis domain={[0, 100]} tickLine={false} axisLine={false} fontSize={12} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="average" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Pass Rate</CardTitle>
              <CardDescription>
                {(() => {
                  const total = passRateData[0].value + passRateData[1].value;
                  const rate = total > 0 ? Math.round((passRateData[0].value / total) * 100) : 0;
                  return `${rate}% pass rate (${total} students, pass mark: ${PASS_MARK}%)`;
                })()}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer config={passRateChartConfig} className="min-h-[300px] w-full">
                <PieChart>
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Pie
                    data={passRateData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={2}
                  >
                    {passRateData.map((entry, index) => (
                      <Cell key={index} fill={entry.fill} />
                    ))}
                  </Pie>
                  <ChartLegend content={<ChartLegendContent nameKey="name" />} />
                </PieChart>
              </ChartContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Performance Distribution</CardTitle>
              <CardDescription>Student count per average range</CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer config={distributionChartConfig} className="min-h-[300px] w-full">
                <BarChart data={distributionData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="range" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="count" fill="var(--chart-3)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Student Performance Ranking</CardTitle>
              <CardDescription>Top 20 students by overall average</CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer config={rankingChartConfig} className="min-h-[400px] w-full">
                <BarChart
                  layout="vertical"
                  data={rankingData}
                  margin={{ top: 5, right: 20, left: 80, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis type="category" dataKey="student" tickLine={false} axisLine={false} fontSize={11} width={70} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="average" fill="var(--chart-5)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
