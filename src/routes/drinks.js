const express = require("express");
const { pool } = require("../db");
const authMiddleware = require("../middleware/auth");

const router = express.Router();
router.use(authMiddleware); // 全エンドポイントに認証必須

function format(row) {
  return {
    id: row.id,
    alcoholId: row.alcohol_id,
    registeredAt: row.registered_at,
    starRating: row.star_rating,
    memo: row.memo,
    imageBase64: row.image_base64,
  };
}

// GET /api/drinks  (自分の記録一覧)
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM user_drinks WHERE user_id = $1 ORDER BY registered_at DESC",
      [req.userId]
    );
    res.json(result.rows.map(format));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "サーバーエラー" });
  }
});

// POST /api/drinks
router.post("/", async (req, res) => {
  const { alcoholId, starRating, memo, imageBase64 } = req.body;
  if (!alcoholId) return res.status(400).json({ error: "alcoholIdは必須です" });

  try {
    const result = await pool.query(
      `INSERT INTO user_drinks (user_id, alcohol_id, star_rating, memo, image_base64)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [req.userId, alcoholId, starRating || null, memo || null, imageBase64 || null]
    );
    res.status(201).json(format(result.rows[0]));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "サーバーエラー" });
  }
});

// PUT /api/drinks/:id
router.put("/:id", async (req, res) => {
  const { starRating, memo } = req.body;
  try {
    const result = await pool.query(
      `UPDATE user_drinks SET star_rating=$1, memo=$2
       WHERE id=$3 AND user_id=$4 RETURNING *`,
      [starRating || null, memo || null, req.params.id, req.userId]
    );
    if (!result.rows[0]) return res.status(404).json({ error: "記録が見つかりません" });
    res.json(format(result.rows[0]));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "サーバーエラー" });
  }
});

// DELETE /api/drinks/:id
router.delete("/:id", async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM user_drinks WHERE id=$1 AND user_id=$2 RETURNING id",
      [req.params.id, req.userId]
    );
    if (!result.rows[0]) return res.status(404).json({ error: "記録が見つかりません" });
    res.json({ deleted: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "サーバーエラー" });
  }
});

module.exports = router;
