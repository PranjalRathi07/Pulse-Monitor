import pool from "../config/db.js";
import {
  sendDownAlert,
  sendRecoveryAlert,
} from "../services/mailer.service.js";

const TICK_INTERVAL_MS = 10_000;
const BATCH_SIZE = 5;
const FAILURE_THRESHOLD = 2;

let timerId = null;
let isTickingRunning = false;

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
        : `Expected status ${monitor.expected_status}, got${response.status}`,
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

    await client.query(
      `INSERT INTO monitor_checks
         (monitor_id, is_up, status_code, response_time_ms, error_message)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        monitor.id,
        result.isUp,
        result.statusCode,
        result.responseTimeMs,
        result.errorMessage,
      ],
    );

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
      const nextFailures = monitor.consecutive_failures + 1;
      const nextStatus =
        nextFailures >= FAILURE_THRESHOLD ? "down" : monitor.current_status;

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

async function runTrick() {
  if (isTickingRunning) return;
  isTickingRunning = true;

  try {
    const { rows: dueMonitors } = await pool.query(
      `SELECT m.*, u.email AS owner_email
       FROM monitors m
       JOIN users u ON u.id = m.user_id
       WHERE m.is_active = TRUE
         AND (
           m.last_checked_at IS NULL
           OR m.last_checked_at + (m.interval_seconds * INTERVAL '1 second') <= NOW()
         )`,
    );

    for (let i = 0; i < dueMonitors.length; i += BATCH_SIZE) {
      const batch = dueMonitors.slice(i, i + BATCH_SIZE);

      await Promise.allSettled(batch.map(processMonitor));
    }
  } catch (err) {
    console.error("Monitor worker trick error:", err);
  } finally {
    isTickingRunning = false;
  }
}

export function startMonitorWorker() {
  if (timerId) return;
  runTrick();
  timerId = setInterval(runTrick, TICK_INTERVAL_MS);
  console.log("Monitor worker started");
}

export function stopMonitorWorker() {
  if (!timerId) return;
  clearInterval(timerId);
  timerId = null;
  console.log("Monitor worker stopped");
}
