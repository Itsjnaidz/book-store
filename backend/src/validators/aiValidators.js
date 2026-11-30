const { z } = require("zod");

// What the customer may send
const discoverSchema = z.object({
  query: z.string().trim().min(3, "Please describe what you need").max(300, "Keep it under 300 characters"),
});

// What we accept back from the AI (anything else is rejected)
const aiOutputSchema = z.object({
  summary: z.string().max(300).optional().default(""),
  picks: z
    .array(
      z.object({
        id: z.string(),
        reason: z.string().max(300).optional().default(""),
      })
    )
    .max(10),
});

module.exports = { discoverSchema, aiOutputSchema };