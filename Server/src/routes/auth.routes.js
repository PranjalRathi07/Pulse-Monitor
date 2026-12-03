import { Router } from "express";
import bcrypt from "bcryptjs";
import pool from "../config/db.js";
import { registerSchema, loginSchema } from "../middleware/auth.validator.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => (err ? reject(err) : resolve()));
  });
}

function destroySession(req) {
  return new Promise((resolve, reject) => {
    req.session.destroy((err) => (err ? reject(err) : resolve()));
  });
}

//POST register
router.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || "Invalid Input",
    });
  }

  const { name, email, password } = parsed.data;

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email, created_at`,
      [name, email, passwordHash],
    );

    const user = rows[0];

    await regenerateSession(req);
    req.session.userId = user.id;

    return res.status(201).json({ success: true, user });
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Email is already register",
      });
    }
    console.error("Register error:", err);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// POST login
router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || "Invalid Input",
    });
  }

  const { email, password } = parsed.data;

  try {
    const { rows } = await pool.query(
      `SELECT id, name, email, password_hash, created_at FROM users WHERE email = $1`,
      [email],
    );

    const user = rows[0];
    const isMatch =
      user && (await bcrypt.compare(password, user.password_hash));

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    await regenerateSession(req);
    req.session.userId = user.id;

    return res.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        created_at: user.created_at,
      },
    });
  } catch (err) {
    console.error("Login Error", err);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// POST logout
router.post("/logout", async (req, res) => {
  try {
    await destroySession(req);
    res.clearCookie("pulse.sid");
    return res.json({
      success: true,
      message: "Logged Out",
    });
  } catch (err) {
    console.error("Logout error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

// GET me
router.get("/me", requireAuth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, name, email, created_at FROM users WHERE id = $1`,
      [req.session.userId],
    );

    if (!rows[0]) {
      await destroySession(req);
      res.clearCookie("pulse.sid");
      return res.status(401).json({
        success: false,
        message: "Session invalid",
      });
    }
    return res.json({
      success: true,
      user: rows[0],
    });
  } catch (err) {
    console.error("Auth me error:", err);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

export default router;
