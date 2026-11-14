// Dev-only Seed entry (GLOSSARY.md): create the Folder skeleton for every
// grade. Refuses when folders already exist — run the Reset first. All logic
// lives in lib/folder-skeleton.
import "dotenv/config";
import { seedSubjectFolders } from "../src/lib/folder-skeleton";

const result = await seedSubjectFolders();

if (!result.success) {
  console.error(`Seed skipped: ${result.error}`);
  process.exit(1);
}

console.log(`Seeded ${result.grades} grades × ${result.subjects} subjects.`);
process.exit(0);
