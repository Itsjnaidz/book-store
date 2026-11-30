require("dotenv").config();
const provider = require("../patterns/ai/GeminiProvider");

(async () => {
  try {
    const out = await provider.generateJson({
      systemPrompt: "You reply only with JSON.",
      userPrompt: 'Return exactly this JSON: {"ok": true, "word": "hello"}',
    });
    console.log("Gemini answered:", out);
  } catch (err) {
    console.error("Failed:", err.code, "-", err.message);
    process.exit(1);
  }
})();