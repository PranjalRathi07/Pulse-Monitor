import pool from "../config/db.js";

const MAX_BATCH_SIZE = 100;
const FLUSH_INTERVAL_MS = 2000;

const buffer = [];
let timerId = null;
let isFlushing = false;

async function flushChecks() {
  if (isFlushing || buffer.length === 0) return;
  isFlushing = true;

  const batch = buffer.splice(0, MAX_BATCH_SIZE);

  try {
    await pool.query(
      `INSERT INTO monitor_checks (monitor_id, is_up, status_code, response_time_ms, error_message, checked_at)
    SELECT * FROM UNNEST(
    $1::int[],
    $2::boolean[],
    $3::int[],
    $4::int[],
    $5::text[],
    $6::timestamptz[])`,
      [
        batch.map((b) => b.monitorId),
        batch.map((b) => b.isUp),
        batch.map((b) => b.statusCode),
        batch.map((b) => b.responseTimeMs),
        batch.map((b) => b.errorMessage),
        batch.map((b) => b.checkedAt),
      ],
    );
  } catch (err) {
    console.error("Failed to flush check batch:", err.message);
    buffer.unshift(...batch);
  } finally {
    isFlushing = false;
  }
}

export function enqueueCheck(entry) {
  buffer.push({
    ...entry,
    checkedAt: entry.checkedAt ?? new Date(),
  });
  if (buffer.length >= MAX_BATCH_SIZE) {
    void flushChecks();
  }
}

export function startCheckBuffer() {
  if (timerId) return;
  timerId = setInterval(() => {
    void flushChecks();
  }, FLUSH_INTERVAL_MS);
}

export async function stopCheckBuffer() {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }

  while (buffer.length > 0) {
    const before = buffer.length;
    await flushChecks();
    if (buffer.length >= before) break;
  }
}
