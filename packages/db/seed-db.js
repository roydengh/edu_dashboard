import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./src/schema/index.js";

const client = postgres("postgresql://postgres:9876@localhost:5432/ap2_dev");

const db = drizzle({ client, schema });

const SUBJECTS = [
  "Mathematics", "Physical Sciences", "Life Sciences", "Agricultural Sciences",
  "Accounting", "Business Studies", "Economics", "Geography", "History",
  "Life Orientation", "Consumer Studies", "Tourism", "Dramatic Arts",
  "Visual Arts", "Music", "Dance Studies", "Design", "Computer Applications Technology",
  "Information Technology", "Engineering Graphics and Design", "Mechanical Technology",
  "Electrical Technology", "Civil Technology", "Technical Mathematics",
  "Technical Sciences", "Agricultural Management Practices", "Agricultural Technology"
];

const SUBFOLDERS = ["Homeworks", "Assignments", "Projects"];
const GRADES = ["10", "11", "12"];

async function seedDatabase() {
  try {
    console.log('Seeding database with grade-aware folders...');
    
    let folderCount = 0;
    
    for (const grade of GRADES) {
      for (const subject of SUBJECTS) {
        const subjectId = crypto.randomUUID();
        
        await db.insert(schema.folders).values({
          id: subjectId,
          name: subject,
          parentId: null,
          grade: grade,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        folderCount++;

        for (const sub of SUBFOLDERS) {
          await db.insert(schema.folders).values({
            id: crypto.randomUUID(),
            name: sub,
            parentId: subjectId,
            grade: grade,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
          folderCount++;
        }
      }
    }
    
    const expectedFolders = GRADES.length * SUBJECTS.length * (SUBFOLDERS.length + 1);
    
    console.log(`\n✓ Database seeded successfully!`);
    console.log(`  Total folders created: ${folderCount}`);
    console.log(`  Expected folders: ${expectedFolders}`);
    console.log(`  Grades: ${GRADES.join(', ')}`);
    console.log(`  Subjects per grade: ${SUBJECTS.length}`);
    console.log(`  Subfolders per subject: ${SUBFOLDERS.length}`);
    
    if (folderCount === expectedFolders) {
      console.log(`\n✓ All expected folders created successfully!`);
    } else {
      console.log(`\n⚠ Warning: Folder count mismatch!`);
    }
    
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
}

seedDatabase().then(() => process.exit(0));
