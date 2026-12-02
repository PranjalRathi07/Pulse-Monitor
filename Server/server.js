import app from "./src/app.js";
import pool from "./src/config/db.js";

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await pool.query("SELECT 1");
    console.log("db connected");

    app.listen(PORT, () => {
      console.log(`running on port ${PORT}`);
    });
  } catch (err) {
    console.log("Failed to connect db", err.message);
    process.exit(1);
  }
}

startServer();
