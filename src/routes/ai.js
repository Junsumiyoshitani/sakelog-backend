const express = require("express");
const fetch = require("node-fetch");
const authMiddleware = require("../middleware/auth");

const router = express.Router();
router.use(authMiddleware);

const API_URL = "https://api.anthropic.com/v1/messages";
const HAIKU   = "claude-haiku-4-5-20251001";
const SONNET  = "claude-sonnet-4-6";

async function callClaude(model, systemPrompt, userText, imageBase64 = null) {
  const content = imageBase64
    ? [
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: imageBase64 } },
        { type: "text", text: userText },
      ]
    : userText;

  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 1000,
      system: systemPrompt,
      messages: [{ role: "user", content }],
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Anthropic API error ${res.status}: ${err}`);
  }
  const data = await res.json();
  return data.content[0].text;
}

function parseJSON(text) {
  const cleaned = text.replace(/```[a-z]*\n?/g, "").replace(/```/g, "").trim();
  return JSON.parse(cleaned);
}

// POST /api/ai/recognize  — 画像認識（Haiku）
router.post("/recognize", async (req, res) => {
  const { imageBase64 } = req.body;
  if (!imageBase64) return res.status(400).json({ error: "imageBase64は必須です" });
  try {
    const text = await callClaude(
      HAIKU,
      "JSONのみで返答。前置き・マークダウン不要",
      `この画像に写っているお酒を特定してください。\nJSON形式のみで回答:\n{"candidates":[{"name":"銘柄名","category":"sake|wine|beer|shochu","confidence":0.0}]}`,
      imageBase64
    );
    res.json(parseJSON(text));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "画像認識に失敗しました" });
  }
});

// POST /api/ai/info  — お酒情報生成（Sonnet）
router.post("/info", async (req, res) => {
  const { name, category } = req.body;
  if (!name) return res.status(400).json({ error: "nameは必須です" });
  try {
    const catPrompt = category
      ? `カテゴリ: ${category}`
      : "カテゴリも推定してください (sake|wine|beer|shochu)";
    const text = await callClaude(
      SONNET,
      "JSONのみで返答。前置き・マークダウン不要",
      `「${name}」というお酒の情報をJSONで教えてください。${catPrompt}\n` +
        `必須フィールド: name, nameReading, manufacturer, region, description(30文字程度), category\n` +
        `カテゴリ別パラメーター（sweetnessLevel/aromaLevel/riceFlavorLevel等の1-5スコア）も含めてください。不明はnull。`
    );
    res.json(parseJSON(text));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "情報取得に失敗しました" });
  }
});

// POST /api/ai/recommend  — おすすめ生成（Sonnet）
router.post("/recommend", async (req, res) => {
  const { recentDrinks } = req.body;
  if (!recentDrinks?.length) return res.json([]);
  try {
    const text = await callClaude(
      SONNET,
      "JSONのみで返答。前置き・マークダウン不要",
      `ユーザーの飲酒記録: ${JSON.stringify(recentDrinks)}\n嗜好を分析し、次に飲むべきお酒を3件推薦してください。\nJSON配列のみで回答:\n[{"name":"銘柄名","category":"sake|wine|beer|shochu","reason":"推薦理由（30文字以内）"}]`
    );
    res.json(parseJSON(text));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "おすすめ生成に失敗しました" });
  }
});

// POST /api/ai/seed  — シードDB生成（Sonnet、初回のみ）
router.post("/seed", async (req, res) => {
  const { name, category } = req.body;
  if (!name || !category) return res.status(400).json({ error: "name・categoryは必須です" });
  try {
    const text = await callClaude(
      SONNET,
      "JSONのみで返答。前置き・マークダウン不要",
      `「${name}」（カテゴリ: ${category}）のお酒情報をJSONで教えてください。\n` +
        `必須フィールド: name, nameReading, manufacturer, region, description(30文字程度), category="${category}"\n` +
        `カテゴリ別パラメーター（sweetnessLevel, aromaLevel等の1-5スコア）も含めること。不明はnull。imageUrlはnull。`
    );
    res.json(parseJSON(text));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "シード生成に失敗しました" });
  }
});

module.exports = router;
