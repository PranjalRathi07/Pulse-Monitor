import app from "./src/app.js";
import pool from "./src/config/db.js";
import {
  monitorQueue,
  redisConnection,
  syncMonitorSchedules,
} from "./src/config/queue.js";

const PORT = process.env.PORT || 5000;

async function startServer() {
  let server;
  try {
    await pool.query("SELECT 1");
    console.log("db connected");

    await syncMonitorSchedules();

    server = app.listen(PORT, () => {
      console.log(`running on port ${PORT}`);
    });
  } catch (err) {
    console.log("Failed to connect db", err.message);
    process.exit(1);
  }

  async function shutdown() {
    server.close(async () => {
      await monitorQueue.close();
      await redisConnection.quit();
      await pool.end();
      process.exit(0);
    });
  }
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

startServer();
