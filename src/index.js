require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { initDB } = require("./db");

const app = express();

// ミドルウェア
app.use(cors());
app.use(express.json({ limit: "10mb" })); // 画像Base64のため大きめに設定

// ルート
app.use("/api/auth",    require("./routes/auth"));
app.use("/api/alcohol", require("./routes/alcohol"));
app.use("/api/drinks",  require("./routes/drinks"));
app.use("/api/ai",      require("./routes/ai"));

// ヘルスチェック
app.get("/", (req, res) => res.json({ status: "ok", service: "SakeLog API" }));

// 404
app.use((req, res) => res.status(404).json({ error: "Not found" }));

// エラーハンドラー
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

const PORT = process.env.PORT || 3000;

(async () => {
  try {
    await initDB();
    app.listen(PORT, () => {
      console.log(`🍶 SakeLog API running on port ${PORT}`);
    });
  } catch (e) {
    console.error("起動エラー:", e);
    process.exit(1);
  }
})();
