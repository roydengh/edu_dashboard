// Report card core tests. Pure — no database; buildStudentReports is a plain
// function over performance rows, so the whole module runs anywhere.

import { describe, test, expect } from "bun:test";
import {
  ACHIEVEMENT_LEVELS,
  buildStudentReports,
  getAchievementLevel,
} from "./report-utils";
import { SCHOOL } from "./school";

function row(
  username: string,
  studentNumber: string,
  subjects: { subjectName: string; subjectAverage: number | null; examMark: number | null }[],
  overallAverage: number | null,
) {
  return {
    studentUsername: username,
    studentNumber,
    subjects: subjects.map((s) => ({ ...s, assignmentMark: null, testMark: null })),
    overallAverage,
  };
}

// Stream subjects are ["Maths", "Science"]; alice also has a History row the
// stream list must never surface. bala has no Science row at all.
const ALICE = row("alice", "101", [
  { subjectName: "Maths", subjectAverage: 72, examMark: 80 },
  { subjectName: "Science", subjectAverage: 45, examMark: 50 },
  { subjectName: "History", subjectAverage: 66, examMark: 70 },
], 65);
const BALA = row("bala", "102", [
  { subjectName: "Maths", subjectAverage: 58, examMark: null },
], null);

const PERF_DATA = {
  students: [ALICE, BALA],
  subjects: ["Maths", "Science"],
};
const NOW = new Date("2026-02-15T10:00:00");

describe("getAchievementLevel", () => {
  test("maps null to null", () => {
    expect(getAchievementLevel(null)).toBeNull();
  });

  const boundaries: [number, number][] = [
    [0, 1], [29, 1],
    [30, 2], [39, 2],
    [40, 3], [49, 3],
    [50, 4], [59, 4],
    [60, 5], [69, 5],
    [70, 6], [79, 6],
    [80, 7], [100, 7],
  ];
  for (const [mark, level] of boundaries) {
    test(`maps ${mark} to level ${level}`, () => {
      expect(getAchievementLevel(mark)).toBe(level);
    });
  }

  test("level descriptions stay in sync with the NSC scale", () => {
    expect(ACHIEVEMENT_LEVELS).toHaveLength(7);
    expect(ACHIEVEMENT_LEVELS.map((l) => l.level)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});

describe("buildStudentReports", () => {
  test("rejects an invalid grade", () => {
    expect(buildStudentReports("9", "A", "1", PERF_DATA, undefined, NOW)).toEqual({
      reports: [],
      error: "Invalid grade",
    });
  });

  test("rejects an invalid term", () => {
    expect(buildStudentReports("10", "A", "5", PERF_DATA, undefined, NOW)).toEqual({
      reports: [],
      error: "Invalid term",
    });
  });

  test("reports when the stream has no performance data", () => {
    expect(buildStudentReports("10", "A", "1", { students: [], subjects: [] }, undefined, NOW)).toEqual({
      reports: [],
      error: "No performance data found for the selected grade, stream, and term",
    });
  });

  test("errors when no student matches the selection", () => {
    expect(buildStudentReports("10", "A", "1", PERF_DATA, ["ghost"], NOW)).toEqual({
      reports: [],
      error: "No matching students found",
    });
  });

  test("filters to the requested students", () => {
    const { reports, error } = buildStudentReports("10", "A", "1", PERF_DATA, ["bala"], NOW);
    expect(error).toBeUndefined();
    expect(reports.map((r) => r.studentUsername)).toEqual(["bala"]);
  });

  test("treats an empty selection as the whole stream", () => {
    const { reports } = buildStudentReports("10", "A", "1", PERF_DATA, [], NOW);
    expect(reports.map((r) => r.studentUsername)).toEqual(["alice", "bala"]);
  });

  test("assembles the card from the stream's subject list", () => {
    const { reports } = buildStudentReports("10", "A", "1", PERF_DATA, undefined, NOW);
    const alice = reports.find((r) => r.studentUsername === "alice")!;

    // History exists on the student but not in the stream list — never surfaces.
    expect(alice.subjects.map((s) => s.subjectName)).toEqual(["Maths", "Science"]);
    expect(alice.subjects[0]).toEqual({
      subjectName: "Maths",
      examMark: 80,
      subjectAverage: 72,
      achievementLevel: 6,
    });
    expect(alice.subjects[1]).toEqual({
      subjectName: "Science",
      examMark: 50,
      subjectAverage: 45,
      achievementLevel: 3,
    });
    expect(alice.overallAverage).toBe(65);
    expect(alice.overallAchievementLevel).toBe(5);
    expect(alice.grade).toBe("10");
    expect(alice.stream).toBe("A");
    expect(alice.term).toBe("1");
    expect(alice.generatedAt).toBe("2026/02/15");
  });

  test("carries the school details on every card", () => {
    const { reports } = buildStudentReports("10", "A", "1", PERF_DATA, undefined, NOW);
    expect(reports).not.toHaveLength(0);
    for (const report of reports) {
      expect(report.school).toEqual(SCHOOL);
    }
  });

  test("a student missing a stream subject gets it excluded", () => {
    const { reports } = buildStudentReports("10", "A", "1", PERF_DATA, undefined, NOW);
    const bala = reports.find((r) => r.studentUsername === "bala")!;

    expect(bala.subjects.map((s) => s.subjectName)).toEqual(["Maths"]);
    expect(bala.subjects[0]).toEqual({
      subjectName: "Maths",
      examMark: null,
      subjectAverage: 58,
      achievementLevel: 4,
    });
    expect(bala.overallAverage).toBeNull();
    expect(bala.overallAchievementLevel).toBeNull();
  });
});
