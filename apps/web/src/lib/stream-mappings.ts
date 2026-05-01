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
