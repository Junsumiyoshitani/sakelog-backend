const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { pool } = require("../db");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

function makeToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "30d" });
}

// POST /api/auth/register
router.post("/register", async (req, res) => {
  const { email, password, name } = req.body;
  if (!email || !password) return res.status(400).json({ error: "email・passwordは必須です" });
  if (password.length < 6) return res.status(400).json({ error: "パスワードは6文字以上にしてください" });

  try {
    const hash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      "INSERT INTO users (email, password_hash, name) VALUES ($1, $2, $3) RETURNING id, email, name",
      [email.toLowerCase(), hash, name || null]
    );
    const user = result.rows[0];
    res.status(201).json({ token: makeToken(user.id), user });
  } catch (e) {
    if (e.code === "23505") return res.status(409).json({ error: "このメールアドレスは既に登録されています" });
    console.error(e);
    res.status(500).json({ error: "サーバーエラー" });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: "email・passwordは必須です" });

  try {
    const result = await pool.query(
      "SELECT id, email, name, password_hash FROM users WHERE email = $1",
      [email.toLowerCase()]
    );
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: "メールアドレスまたはパスワードが間違っています" });
    }
    const { password_hash, ...safeUser } = user;
    res.json({ token: makeToken(user.id), user: safeUser });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "サーバーエラー" });
  }
});

// GET /api/auth/me
router.get("/me", authMiddleware, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, email, name, created_at FROM users WHERE id = $1",
      [req.userId]
    );
    if (!result.rows[0]) return res.status(404).json({ error: "ユーザーが見つかりません" });
    res.json(result.rows[0]);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "サーバーエラー" });
  }
});

module.exports = router;
