require("dotenv").config();
require("../config/db");

const url = process.argv[2];
if (!url || !url.startsWith("https://")) {
  console.error("Usage: node src/utils/registerWebhook.js https://YOUR-PUBLIC-URL/api/v1/webhooks/payment");
  process.exit(1);
}

(async () => {
  const auth = Buffer.from(`${process.env.PAYMONGO_SECRET_KEY}:`).toString("base64");
  const res = await fetch("https://api.paymongo.com/v1/webhooks", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      data: { attributes: { url, events: ["checkout_session.payment.paid"] } },
    }),
  });
  const json = await res.json();
  if (!res.ok) {
    console.error(JSON.stringify(json, null, 2));
    process.exit(1);
  }
  console.log("Webhook registered:", json.data.id);
  console.log("Put this in backend/.env (never commit it):");
  console.log(`PAYMONGO_WEBHOOK_SECRET=${json.data.attributes.secret_key}`);
})();