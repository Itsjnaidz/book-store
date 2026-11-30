require("dotenv").config();

async function test() {
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: "Reply with hello" }] }],
      }),
    }
  );

  console.log("HTTP", response.status);
  console.log(await response.text());
}

test().catch(console.error);
