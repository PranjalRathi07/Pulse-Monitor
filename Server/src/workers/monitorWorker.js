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
    }
  } catch (err) {}
}
