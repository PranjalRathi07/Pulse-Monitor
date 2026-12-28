import pool from "../config/db.js";
import { Worker } from "bullmq";
import { redisConnection } from "../config/queue.js";
import {
  sendDownAlert,
  sendRecoveryAlert,
} from "../services/mailer.service.js";
import { randomUUID } from "node:crypto";
import {
  enqueueCheck,
  startCheckBuffer,
  stopCheckBuffer,
} from "../services/checkBuffer.service.js";

const FAILURE_THRESHOLD = 2;

const RELEASE_LOCK_LUA = `if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("del", KEYS[1])
else 
  return 0
end`;

let worker = null;

async function pingTarget(monitor) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), monitor.timeout_ms);
  const start = performance.now();

  try {
    const response = await fetch(monitor.url, {
      method: monitor.method,
      signal: controller.signal,
      redirect: "follow",
    });

    const responseTimeMs = Math.round(performance.now() - start);
    const isUp = response.status === monitor.expected_status;

    return {
      isUp,
      statusCode: response.status,
      responseTimeMs,
      errorMessage: isUp
        ? null
        : `Expected status ${monitor.expected_status}, got ${response.status}`,
    };
  } catch (err) {
    const responseTimeMs = Math.round(performance.now() - start);
    const errorMessage =
      err.name === "AbortError"
        ? `Request timed out after ${monitor.timeout_ms}ms`
        : err.cause?.code || err.message || "Network error";

    return {
      isUp: false,
      statusCode: null,
      responseTimeMs,
      errorMessage,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function processMonitor(monitor) {
  const result = await pingTarget(monitor);
  const recipient = monitor.alert_emails || monitor.owner_email;

  const client = await pool.connect();
  let alertToSend = null;

  try {
    await client.query("BEGIN");

    const freshRes = await client.query(
      `SELECT id, is_active, current_status,
      consecutive_failures
      FROM monitors
      WHERE id = $1
      FOR UPDATE`,
      [monitor.id],
    );
    const freshMonitor = freshRes.rows[0];
    if (!freshMonitor || !freshMonitor.is_active) {
      await client.query("ROLLBACK");
      return;
    }

    if (result.isUp) {
      await client.query(
        `UPDATE monitors
         SET current_status = 'up',
             consecutive_failures = 0,
             last_checked_at = NOW(),
             updated_at = NOW()
         WHERE id = $1`,
        [monitor.id],
      );

      const resolvedRes = await client.query(
        `UPDATE incidents
         SET resolved_at = NOW()
         WHERE monitor_id = $1 AND resolved_at IS NULL
         RETURNING *`,
        [monitor.id],
      );

      if (resolvedRes.rows[0]) {
        alertToSend = { type: "recovery", incident: resolvedRes.rows[0] };
      }
    } else {
      const nextFailures = freshMonitor.consecutive_failures + 1;
      const nextStatus =
        nextFailures >= FAILURE_THRESHOLD
          ? "down"
          : freshMonitor.current_status;

      await client.query(
        `UPDATE monitors
         SET current_status = $1,
             consecutive_failures = $2,
             last_checked_at = NOW(),
             updated_at = NOW()
         WHERE id = $3`,
        [nextStatus, nextFailures, monitor.id],
      );

      if (nextFailures >= FAILURE_THRESHOLD) {
        const openedRes = await client.query(
          `INSERT INTO incidents (monitor_id, cause)
           VALUES ($1, $2)
           ON CONFLICT (monitor_id) WHERE resolved_at IS NULL DO NOTHING
           RETURNING *`,
          [monitor.id, result.errorMessage],
        );

        if (openedRes.rows[0]) {
          alertToSend = { type: "down", incident: openedRes.rows[0] };
        }
      }
    }

    await client.query("COMMIT");

    enqueueCheck({
      monitorId: monitor.id,
      isUp: result.isUp,
      statusCode: result.statusCode,
      responseTimeMs: result.responseTimeMs,
      errorMessage: result.errorMessage,
      checkedAt: new Date(),
    });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(`Worker DB error for monitor ${monitor.id}:`, err);
    return;
  } finally {
    client.release();
  }

  // send email after commit
  try {
    if (alertToSend?.type === "down") {
      const sent = await sendDownAlert({
        to: recipient,
        monitorName: monitor.name,
        url: monitor.url,
        cause: alertToSend.incident.cause,
        startedAt: alertToSend.incident.started_at,
      });
      if (sent) {
        await pool.query(
          `UPDATE incidents SET notified_down = TRUE WHERE id = $1`,
          [alertToSend.incident.id],
        );
      }
    } else if (alertToSend?.type === "recovery") {
      const sent = await sendRecoveryAlert({
        to: recipient,
        monitorName: monitor.name,
        url: monitor.url,
        startedAt: alertToSend.incident.started_at,
        resolvedAt: alertToSend.incident.resolved_at,
      });

      if (sent) {
        await pool.query(
          `UPDATE incidents SET notified_up = TRUE WHERE id = $1`,
          [alertToSend.incident.id],
        );
      }
    }
  } catch (err) {
    console.error(`Alert email error for monitor ${monitor.id}:`, err.message);
  }
}

export async function startMonitorWorker() {
  if (worker) return;

  startCheckBuffer();

  const WORKER_CONCURRENCY = Number(process.env.WORKER_CONCURRENCY || 50);

  worker = new Worker(
    "monitor-checks",
    async (job) => {
      const monitorId = job.data.monitorId;
      const lockKey = `monitor:lock:${monitorId}`;
      const lockToken = randomUUID();

      const acquired = await redisConnection.set(
        lockKey,
        lockToken,
        "EX",
        45,
        "NX",
      );

      if (acquired !== "OK") {
        console.log(`Skipping overlapping check for monitor ${monitorId}`);
        return;
      }

      try {
        const { rows } = await pool.query(
          `SELECT m.*, u.email AS owner_email
         FROM monitors m
         JOIN users u ON u.id = m.user_id
         WHERE m.id = $1 AND m.is_active = TRUE`,
          [job.data.monitorId],
        );
        if (rows[0]) {
          await processMonitor(rows[0]);
        }
      } finally {
        await redisConnection.eval(RELEASE_LOCK_LUA, 1, lockKey, lockToken);
      }
    },
    {
      connection: redisConnection,
      concurrency: WORKER_CONCURRENCY,
    },
  );

  worker.on("failed", (job, err) => {
    console.error(`Job ${job?.id} failed:`, err.message);
  });
}

export async function stopMonitorWorker() {
  if (worker) await worker.close();
  await stopCheckBuffer();
  await redisConnection.quit();
  worker = null;
}
