const express = require("express");
const { pool } = require("../db");

const router = express.Router();

// DBレコードを整形して返す
function format(row) {
  return {
    id: row.id,
    category: row.category,
    name: row.name,
    nameReading: row.name_reading,
    manufacturer: row.manufacturer,
    region: row.region,
    description: row.description,
    imageUrl: row.image_url,
    isUserAdded: row.is_user_added,
    addedAt: row.added_at,
    ...row.params, // カテゴリ別フィールドを展開
  };
}

// GET /api/alcohol?q=検索クエリ
router.get("/", async (req, res) => {
  try {
    const { q } = req.query;
    let result;
    if (q) {
      result = await pool.query(
        `SELECT * FROM alcohol_db
         WHERE name ILIKE $1 OR name_reading ILIKE $1 OR manufacturer ILIKE $1
         ORDER BY name LIMIT 30`,
        [`%${q}%`]
      );
    } else {
      result = await pool.query("SELECT * FROM alcohol_db ORDER BY added_at DESC LIMIT 200");
    }
    res.json(result.rows.map(format));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "サーバーエラー" });
  }
});

// GET /api/alcohol/:id
router.get("/:id", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM alcohol_db WHERE id = $1", [req.params.id]);
    if (!result.rows[0]) return res.status(404).json({ error: "見つかりません" });
    res.json(format(result.rows[0]));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "サーバーエラー" });
  }
});

// POST /api/alcohol  (AIが生成した情報を保存)
router.post("/", async (req, res) => {
  const { category, name, nameReading, manufacturer, region, description, imageUrl, isUserAdded, ...params } = req.body;
  if (!category || !name) return res.status(400).json({ error: "category・nameは必須です" });

  try {
    // 同名チェック
    const exists = await pool.query(
      "SELECT id FROM alcohol_db WHERE name = $1 AND category = $2",
      [name, category]
    );
    if (exists.rows[0]) return res.json(format(exists.rows[0]));

    const result = await pool.query(
      `INSERT INTO alcohol_db (category, name, name_reading, manufacturer, region, description, image_url, is_user_added, params)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [category, name, nameReading || null, manufacturer || null, region || null, description || null, imageUrl || null, isUserAdded ?? true, params]
    );
    res.status(201).json(format(result.rows[0]));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "サーバーエラー" });
  }
});

module.exports = router;
