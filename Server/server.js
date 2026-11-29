import express from "express";
import pool from "./db.js";

const app = express();
const PORT = process.env.PORT || 5000;

app.get("/api/health", async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT NOW() AS time, current_database() AS db",
    );
    res.json({ status: "ok", ...rows[0] });
  } catch (err) {
    res.status(500).json({ status: "error", error: err.message });
  }
});

try {
  const { rows } = await pool.query("SELECT NOW(), current_database()");
  console.log("PostgreSQL connected:", rows[0]);
  app.listen(PORT, () =>
    console.log(`Server running on http://localhost:${PORT}`),
  );
} catch (err) {
  console.error("Failed to connect to PostgreSQL:", err.message);
  process.exit(1);
}
