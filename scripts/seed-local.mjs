// Resets the local development database.
// The next `npm run dev` start reseeds it with the labeled demo data.
import { existsSync, rmSync } from "node:fs";
import path from "node:path";

const file = path.join(process.cwd(), ".data", "db.json");
if (existsSync(file)) {
  rmSync(file);
  console.log("Removed local database:", file);
} else {
  console.log("No local database found at", file);
}
console.log("Start the app (npm run dev) to reseed the local database with demo data.");
