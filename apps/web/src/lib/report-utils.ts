export type AchievementLevel = {
  level: number;
  description: string;
  percentage: string;
};

export const ACHIEVEMENT_LEVELS: AchievementLevel[] = [
  { level: 1, description: "Not Achieved", percentage: "0-29%" },
  { level: 2, description: "Elementary Achievement", percentage: "30-39%" },
  { level: 3, description: "Moderate Achievement", percentage: "40-49%" },
  { level: 4, description: "Adequate Achievement", percentage: "50-59%" },
  { level: 5, description: "Substantial Achievement", percentage: "60-69%" },
  { level: 6, description: "Meritorious Achievement", percentage: "70-79%" },
  { level: 7, description: "Outstanding Achievement", percentage: "80-100%" },
];

export function getAchievementLevel(mark: number | null): number | null {
  if (mark === null) return null;
  if (mark >= 80) return 7;
  if (mark >= 70) return 6;
  if (mark >= 60) return 5;
  if (mark >= 50) return 4;
  if (mark >= 40) return 3;
  if (mark >= 30) return 2;
  return 1;
}

export function getAchievementLevelDescription(level: number | null): string {
  if (level === null) return "N/A";
  return ACHIEVEMENT_LEVELS.find((l) => l.level === level)?.description ?? "N/A";
}
