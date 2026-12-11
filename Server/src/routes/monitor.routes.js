import { Router } from "express";
import pool from "../config/db.js";
import { requireAuth } from "../middleware/requireAuth.js";
import {
  createMonitorSchema,
  updateMonitorSchema,
} from "../middleware/monitor.validator.js";
import { monitorQueue } from "../config/queue.js";

const router = Router();

router.use(requireAuth);

function parseId(param) {
  const id = Number(param);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function syncMonitorSchedule(monitor) {
  const schedulerId = `monitor-${monitor.id}`;
  if (monitor.is_active) {
    await monitorQueue.upsertJobScheduler(
      schedulerId,
      { every: monitor.interval_seconds * 1000 },
      { name: "check-monitor", data: { monitorId: monitor.id } },
    );
  } else {
    await monitorQueue.removeJobScheduler(schedulerId);
  }
}

//POST create Monitor
router.post("/", async (req, res) => {
  const parsed = createMonitorSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || "Invalid Input",
    });
  }

  const {
    name,
    url,
    method,
    interval_seconds,
    timeout_ms,
    expected_status,
    alert_emails,
    is_active,
  } = parsed.data;

  try {
    const { rows } = await pool.query(
      `INSERT INTO monitors
        (user_id, name, url, method, interval_seconds, timeout_ms, expected_status, alert_emails, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        req.session.userId,
        name,
        url,
        method,
        interval_seconds,
        timeout_ms,
        expected_status,
        alert_emails ?? null,
        is_active,
      ],
    );
    const monitor = rows[0];
    if (monitor.is_active) {
      await syncMonitorSchedule(monitor);
    }

    return res.status(201).json({
      success: true,
      monitor,
    });
  } catch (err) {
    console.error("Create monitor error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

// GET monitor
router.get("/", async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT
         m.*,
         COUNT(mc.id)::int AS checks_24h,
         ROUND(
           100.0 * COUNT(mc.id) FILTER (WHERE mc.is_up = TRUE) / NULLIF(COUNT(mc.id), 0),
           2
         ) AS uptime_24h,
         ROUND(AVG(mc.response_time_ms) FILTER (WHERE mc.is_up = TRUE))::int AS avg_response_ms_24h
       FROM monitors m
       LEFT JOIN monitor_checks mc
         ON mc.monitor_id = m.id
         AND mc.checked_at >= NOW() - INTERVAL '24 hours'
       WHERE m.user_id = $1
       GROUP BY m.id
       ORDER BY m.created_at DESC`,
      [req.session.userId],
    );

    return res.json({
      success: true,
      monitors: rows,
    });
  } catch (err) {
    console.error("List monitors error:", err);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

//GET monitors:id
router.get("/:id", async (req, res) => {
  const monitorId = parseId(req.params.id);
  if (!monitorId) {
    return res.status(400).json({
      success: false,
      message: "Invalid MonitorID",
    });
  }
  try {
    const monitorRes = await pool.query(
      `SELECT * FROM monitors WHERE id = $1 AND user_id = $2`,
      [monitorId, req.session.userId],
    );

    const monitor = monitorRes.rows[0];
    if (!monitor) {
      return res.status(404).json({
        success: false,
        message: "Monitor not found",
      });
    }

    const [statsRes, checksRes, incidentsRes] = await Promise.all([
      pool.query(
        `SELECT
           ROUND(
             100.0 * COUNT(*) FILTER (WHERE is_up AND checked_at >= NOW() - INTERVAL '24 hours')
             / NULLIF(COUNT(*) FILTER (WHERE checked_at >= NOW() - INTERVAL '24 hours'), 0),
             2
           ) AS uptime_24h,
           ROUND(
             100.0 * COUNT(*) FILTER (WHERE is_up AND checked_at >= NOW() - INTERVAL '7 days')
             / NULLIF(COUNT(*) FILTER (WHERE checked_at >= NOW() - INTERVAL '7 days'), 0),
             2
           ) AS uptime_7d,
           ROUND(
             100.0 * COUNT(*) FILTER (WHERE is_up AND checked_at >= NOW() - INTERVAL '30 days')
             / NULLIF(COUNT(*) FILTER (WHERE checked_at >= NOW() - INTERVAL '30 days'), 0),
             2
           ) AS uptime_30d,
           ROUND(AVG(response_time_ms) FILTER (WHERE is_up AND checked_at >= NOW() - INTERVAL '24 hours'))::int AS avg_response_ms_24h
         FROM monitor_checks
         WHERE monitor_id = $1
           AND checked_at >= NOW() - INTERVAL '30 days'`,
        [monitorId],
      ),
      pool.query(
        `SELECT id, is_up, status_code, response_time_ms, error_message, checked_at
         FROM monitor_checks
         WHERE monitor_id = $1
         ORDER BY checked_at DESC
         LIMIT 50`,
        [monitorId],
      ),
      pool.query(
        `SELECT
           id,
           started_at,
           resolved_at,
           cause,
           EXTRACT(EPOCH FROM (COALESCE(resolved_at, NOW()) - started_at))::int AS duration_seconds
         FROM incidents
         WHERE monitor_id = $1
         ORDER BY started_at DESC
         LIMIT 20`,
        [monitorId],
      ),
    ]);

    return res.json({
      success: true,
      monitor,
      stats: statsRes.rows[0],
      recentChecks: checksRes.rows,
      incidents: incidentsRes.rows,
    });
  } catch (err) {
    console.error("Get monitor details error: ", err);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

//PATCH monitor id
router.patch("/:id", async (req, res) => {
  const monitorId = parseId(req.params.id);
  if (!monitorId) {
    return res.status(400).json({
      success: false,
      message: "Invalid monitor ID",
    });
  }

  const parsed = updateMonitorSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || "Invalid Input",
    });
  }

  const allowedFields = [
    "name",
    "url",
    "method",
    "interval_seconds",
    "timeout_ms",
    "expected_status",
    "alert_emails",
    "is_active",
  ];

  const updates = [];
  const values = [];

  for (const field of allowedFields) {
    if (parsed.data[field] !== undefined) {
      values.push(parsed.data[field]);
      updates.push(`${field} = $${values.length}`);
    }
  }

  values.push(monitorId, req.session.userId);
  const idIdx = values.length - 1;
  const userIdx = values.length;

  try {
    const { rows } = await pool.query(
      `UPDATE monitors
       SET ${updates.join(", ")}, updated_at = NOW()
       WHERE id = $${idIdx} AND user_id = $${userIdx}
       RETURNING *`,
      values,
    );

    if (!rows[0]) {
      return res.status(404).json({
        success: false,
        message: "Monitor not found",
      });
    }
    const monitor = rows[0];
    await syncMonitorSchedule(monitor);

    return res.json({
      success: true,
      monitor: rows[0],
    });
  } catch (err) {
    console.error("Update monitor error", err);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

//DELETE monitor id
router.delete("/:id", async (req, res) => {
  const monitorId = parseId(req.params.id);
  if (!monitorId) {
    return res.status(400).json({
      success: false,
      message: "Invalid monitor ID",
    });
  }

  try {
    const { rows } = await pool.query(
      `DELETE FROM monitors
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [monitorId, req.session.userId],
    );

    if (!rows[0]) {
      return res.status(404).json({
        success: false,
        message: "Monitor not found",
      });
    }
    await monitorQueue.removeJobScheduler(`monitor-${monitorId}`);

    return res.json({
      success: true,
      message: "Monitor delete",
    });
  } catch (err) {
    console.error("Delete monitor error: ", err);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

export default router;
