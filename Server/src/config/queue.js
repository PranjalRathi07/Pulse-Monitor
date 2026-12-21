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
  const lockKey = "pulse:sync_schedules_lock";
  const acquired = await redisConnection.set(lockKey, "1", "EX", 30, "NX");
  if (acquired !== "OK") return;

  try {
    const { rows } = await pool.query(
      `SELECT id, interval_seconds, is_active FROM monitors WHERE is_active = TRUE`,
    );

    const activeIds = new Set(rows.map((m) => `monitor-${m.id}`));

    await Promise.all(rows.map((m) => syncMonitorSchedule(m)));

    const existing = await monitorQueue.getJobSchedulers(0, -1);
    const stale = existing.filter(
      (s) => s.key.startsWith("monitor-") && !activeIds.has(s.key),
    );

    await Promise.all(stale.map((s) => monitorQueue.removeJobScheduler(s.key)));
  } finally {
    await redisConnection.del(lockKey);
  }
}
