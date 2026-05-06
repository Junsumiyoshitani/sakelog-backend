const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl:
    process.env.NODE_ENV === "production"
      ? { rejectUnauthorized: false }
      : false,
});

const initDB = async () => {
  await pool.query(`
    CREATE EXTENSION IF NOT EXISTS "pgcrypto";

    -- ユーザーテーブル
    CREATE TABLE IF NOT EXISTS users (
      id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email       VARCHAR(255) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      name        VARCHAR(255),
      created_at  TIMESTAMP DEFAULT NOW()
    );

    -- お酒マスターDB（全ユーザー共有）
    CREATE TABLE IF NOT EXISTS alcohol_db (
      id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      category      VARCHAR(20) NOT NULL,
      name          VARCHAR(255) NOT NULL,
      name_reading  VARCHAR(255),
      manufacturer  VARCHAR(255),
      region        VARCHAR(255),
      description   TEXT,
      image_url     TEXT,
      is_user_added BOOLEAN DEFAULT false,
      params        JSONB DEFAULT '{}',
      added_at      TIMESTAMP DEFAULT NOW()
    );

    -- ユーザー飲酒記録（個人ごと）
    CREATE TABLE IF NOT EXISTS user_drinks (
      id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id       UUID REFERENCES users(id) ON DELETE CASCADE,
      alcohol_id    UUID REFERENCES alcohol_db(id) ON DELETE CASCADE,
      registered_at TIMESTAMP DEFAULT NOW(),
      star_rating   INTEGER CHECK (star_rating BETWEEN 1 AND 5),
      memo          TEXT CHECK (char_length(memo) <= 100),
      image_base64  TEXT
    );

    -- 全文検索用インデックス
    CREATE INDEX IF NOT EXISTS idx_alcohol_name ON alcohol_db USING gin(to_tsvector('simple', name));
    CREATE INDEX IF NOT EXISTS idx_user_drinks_user ON user_drinks(user_id);
    CREATE INDEX IF NOT EXISTS idx_user_drinks_registered ON user_drinks(registered_at DESC);
  `);
  console.log("✅ DB初期化完了");
};

module.exports = { pool, initDB };
