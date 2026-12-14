import "dotenv/config";
import pool from "./src/config/db.js";
import {
  startMonitorWorker,
  stopMonitorWorker,
} from "./src/workers/monitorWorker.js";

async function bootWorker() {
  try {
    await pool.query("SELECT 1");
    console.log("Worker DB connected");

    await startMonitorWorker();
    console.log(
      `Monitor worker running (concurrency = ${process.env.WORKER_CONCURRENCY || 50})`,
    );
  } catch (err) {
    console.error("Failed to start worker:", err.message);
    process.exit(1);
  }

  async function shutdown() {
    console.log("Shutting down worker..");
    await stopMonitorWorker();
    await pool.end();
    process.exit(0);
  }

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

bootWorker();
