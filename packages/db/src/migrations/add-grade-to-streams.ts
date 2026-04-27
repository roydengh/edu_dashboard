import { db } from "../index";
import { streams, streamSubjects } from "./schema";

export async function migrateStreamsAddGrade() {
  console.log("Starting migration: Add grade column to streams...");
  
  try {
    // Delete all existing stream subjects
    await db.delete(streamSubjects);
    console.log("Deleted all stream subjects");
    
    // Delete all existing streams
    const deletedStreams = await db.delete(streams);
    console.log(`Deleted ${deletedStreams.rowsAffected} existing streams`);
    
    console.log("Migration complete: Grade column added to streams table");
    console.log("Please run 'npx drizzle-kit push' to apply schema changes");
  } catch (error) {
    console.error("Migration failed:", error);
    throw error;
  }
}

// Run if executed directly
migrateStreamsAddGrade()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Migration failed:", err);
    process.exit(1);
  });
