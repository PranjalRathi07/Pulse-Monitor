import app from "./src/app.js";
import pool from "./src/config/db.js";
import {
  startMonitorWorker,
  stopMonitorWorker,
} from "./src/workers/monitorWorker.js";

const PORT = process.env.PORT || 5000;

async function startServer() {
  let server;
  try {
    await pool.query("SELECT 1");
    console.log("db connected");

    await startMonitorWorker();

    server = app.listen(PORT, () => {
      console.log(`running on port ${PORT}`);
    });
  } catch (err) {
    console.log("Failed to connect db", err.message);
    process.exit(1);
  }

  async function shutdown() {
    await stopMonitorWorker();
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  }
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

startServer();
