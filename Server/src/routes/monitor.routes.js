import { Router } from "express";
import pool from "../config/db";
import { requireAuth } from "../middleware/requireAuth";
import {
  createMonitorSchema,
  updateMonitorSchema,
} from "../middleware/monitor.validator";
import { success } from "zod";

const router = Router();

router.use(requireAuth);

function parseId(param) {
  const id = Number(param);
  return Number.isInteger(id) && id > 0 ? id : null;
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

    return res.status(201).json({
      success: true,
      monitor: rows[0],
    });
  } catch (err) {
    console.error("Create monitor error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});
