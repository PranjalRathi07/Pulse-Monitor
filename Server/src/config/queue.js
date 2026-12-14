import IORedis from "ioredis";
import pool from "./db.js";
import { Queue } from "bullmq";

export const redisConnection = new IORedis(
  process.env.REDIS_URL || "redis://127.0.0.1:6379",
  {
    maxRetriesPerRequest: null,
  },
);

export const monitorQueue = new Queue("monitor-checks", {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 1,
    removeOnComplete: 100,
    removeOnFail: 500,
  },
});

export function getMonitorOffsetMs(monitorId, everyMs) {
  return 1 + ((monitorId * 997) % Math.max(1, everyMs - 1));
}

export async function syncMonitorSchedule(monitor) {
  const schedulerId = `monitor-${monitor.id}`;

  if (!monitor.is_active) {
    await monitorQueue.removeJobScheduler(schedulerId);
    return;
  }

  const everyMs = monitor.interval_seconds * 1000;
  const offset = getMonitorOffsetMs(monitor.id, everyMs);

  await monitorQueue.upsertJobScheduler(
    schedulerId,
    { every: everyMs, offset },
    { name: "check-monitor", data: { monitorId: monitor.id } },
  );
}

export async function syncMonitorSchedules() {
  const { rows } = await pool.query(
    `SELECT id, interval_seconds, is_active FROM monitors WHERE is_active = TRUE`,
  );

  await Promise.all(rows.map((m) => syncMonitorSchedule(m)));
}
