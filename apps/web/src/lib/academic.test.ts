// Pure tests for the academic spine (GLOSSARY.md): the vocabulary's internal
// coherence and the grade-statistics assembly. No DB — callers fetch each
// table once and the assembly happens here.

import { describe, test, expect } from "bun:test";
import {
  GRADES,
  SUBJECTS,
  DEFAULT_SUBJECTS,
  STREAM_DEFAULT_SUBJECTS,
  STREAM_MAPPINGS,
  buildGradeStatistics,
  type GradeStatistics,
} from "./academic";

describe("spine vocabulary", () => {
  test("every default subject is a real Subject", () => {
    for (const subject of DEFAULT_SUBJECTS) {
      expect(SUBJECTS.includes(subject), subject).toBe(true);
    }
    for (const subjects of Object.values(STREAM_DEFAULT_SUBJECTS)) {
      for (const subject of subjects) {
        expect(SUBJECTS.includes(subject), subject).toBe(true);
      }
    }
  });

  test("every default stream subject belongs to a real stream key", () => {
    for (const key of Object.keys(STREAM_DEFAULT_SUBJECTS)) {
      expect(key in STREAM_MAPPINGS, key).toBe(true);
    }
  });
});

describe("buildGradeStatistics", () => {
  const stream = (id: string, key: string, grade: string, name = `Stream ${key}`) => ({
    id,
    key,
    name,
    icon: "Beaker",
    grade,
  });
  const student = (grade: string, stream: string) => ({ grade, stream });
  const subject = (streamId: string, subjectName: string) => ({ streamId, subjectName });

  test("one row per grade, in spine order, even when empty", () => {
    const stats = buildGradeStatistics([], [], []);
    expect(stats.map((s) => s.grade)).toEqual([...GRADES]);
    expect(stats.every((s) => s.studentCount === 0 && s.streamCount === 0 && s.streams.length === 0)).toBe(true);
  });

  test("students and streams land in their grade", () => {
    const stats = buildGradeStatistics(
      [student("10", "A"), student("10", "A"), student("10", "B"), student("11", "A")],
      [stream("s-a", "A", "10"), stream("s-b", "B", "10"), stream("s-c", "A", "11")],
      [],
    );
    const grade10 = stats.find((s) => s.grade === "10") as GradeStatistics;
    const grade11 = stats.find((s) => s.grade === "11") as GradeStatistics;
    expect(grade10.studentCount).toBe(3);
    expect(grade10.streamCount).toBe(2);
    expect(grade10.streams.map((st) => st.key)).toEqual(["A", "B"]);
    expect(grade10.streams[0].studentCount).toBe(2);
    expect(grade10.streams[1].studentCount).toBe(1);
    expect(grade11.studentCount).toBe(1);
    expect(grade11.streams[0].id).toBe("s-c");
  });

  test("subjects attach to their own stream only", () => {
    const stats = buildGradeStatistics(
      [],
      [stream("s-a", "A", "10"), stream("s-b", "B", "10")],
      [subject("s-a", "Physical Sciences"), subject("s-a", "Mathematics"), subject("s-b", "Accounting")],
    );
    const grade10 = stats.find((s) => s.grade === "10") as GradeStatistics;
    expect(grade10.streams[0].subjects).toEqual(["Physical Sciences", "Mathematics"]);
    expect(grade10.streams[1].subjects).toEqual(["Accounting"]);
  });

  test("a stream with no students reports a zero count, not a gap", () => {
    const stats = buildGradeStatistics([], [stream("s-a", "A", "12")], []);
    const grade12 = stats.find((s) => s.grade === "12") as GradeStatistics;
    expect(grade12.streamCount).toBe(1);
    expect(grade12.streams[0].studentCount).toBe(0);
  });
});
