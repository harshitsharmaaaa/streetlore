try {
  process.loadEnvFile?.(".env.local");
} catch {}
import { startWorker } from "../lib/worker";

startWorker();
console.log("streetlore worker started (polling processing_jobs every 2s)");
setInterval(() => {}, 60_000);
