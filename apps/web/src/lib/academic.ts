// The academic spine (GLOSSARY.md): the Grade × Stream × Subject vocabulary
// every domain filters, organizes, and builds folders by. One home — the
// whitelists live here, nowhere else; a new grade or subject is one edit in
// this file. Also the spine's own statistics: buildGradeStatistics assembles
// the per-grade view from one pass over each table.

export const GRADES: readonly string[] = ["10", "11", "12"];

export const TERMS: readonly string[] = ["1", "2", "3", "4"];

export const SUBJECTS: readonly string[] = [
  "Accounting",
  "Agricultural Sciences",
  "Afrikaans First Additional Language",
  "Business Studies",
  "Computer Applications Technology",
  "Consumer Studies",
  "Dance Studies",
  "Design",
  "Dramatic Arts",
  "Economics",
  "Electrical Technology",
  "English Home Language",
  "Geography",
  "History",
  "Hospitality Studies",
  "Information Technology",
  "Life Orientation",
  "Life Sciences",
  "Mathematical Literacy",
  "Mathematics",
  "Mechanical Technology",
  "Music",
  "Physical Sciences",
  "Religious Studies",
  "Tourism",
  "Visual Arts",
];

export const STREAM_MAPPINGS: Record<string, { name: string; icon: string }> = {
  A: { name: "Science", icon: "Beaker" },
  B: { name: "Commerce", icon: "Briefcase" },
  C: { name: "Humanities", icon: "Palette" },
  D: { name: "Technical", icon: "Globe" },
  E: { name: "Other", icon: "BookOpen" },
};

export const STREAM_KEYS = ["A", "B", "C", "D", "E"] as const;

export const DEFAULT_SUBJECTS = ["English Home Language", "Life Orientation"];

export const STREAM_DEFAULT_SUBJECTS: Record<string, string[]> = {
  A: ["Physical Sciences", "Life Sciences", "Mathematics"],
  B: ["Accounting", "Business Studies", "Economics", "Mathematics"],
  C: ["History", "Geography", "Mathematical Literacy"],
  D: ["Computer Applications Technology", "Information Technology", "Mathematics"],
  E: [],
};

export const AVAILABLE_ICONS = [
  "Beaker",
  "Briefcase",
  "Globe",
  "Palette",
  "BookOpen",
  "Calculator",
  "Atom",
  "Music",
  "Award",
  "FileText",
] as const;

export type StreamIcon = (typeof AVAILABLE_ICONS)[number];

// ---------------------------------------------------------------------------
// The spine's statistics — pure, so the grade overview is testable without a
// database. Callers fetch each table once; assembly happens here.
// ---------------------------------------------------------------------------

export type GradeStatistics = {
  grade: string;
  studentCount: number;
  streamCount: number;
  streams: {
    id: string;
    key: string;
    name: string;
    icon: string;
    studentCount: number;
    subjects: string[];
  }[];
};

export function buildGradeStatistics(
  students: ReadonlyArray<{ grade: string; stream: string }>,
  streams: ReadonlyArray<{ id: string; key: string; name: string; icon: string; grade: string }>,
  streamSubjects: ReadonlyArray<{ streamId: string; subjectName: string }>,
): GradeStatistics[] {
  return GRADES.map((grade) => {
    const gradeStreams = streams.filter((s) => s.grade === grade);
    const gradeStudents = students.filter((st) => st.grade === grade);

    return {
      grade,
      studentCount: gradeStudents.length,
      streamCount: gradeStreams.length,
      streams: gradeStreams.map((stream) => ({
        id: stream.id,
        key: stream.key,
        name: stream.name,
        icon: stream.icon,
        studentCount: gradeStudents.filter((st) => st.stream === stream.key).length,
        subjects: streamSubjects
          .filter((ss) => ss.streamId === stream.id)
          .map((ss) => ss.subjectName),
      })),
    };
  });
}
