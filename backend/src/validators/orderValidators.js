const { z } = require("zod");

const checkoutSchema = z.object({
  shipping: z.object({
    fullName: z.string().trim().min(2, "Full name is required").max(100),
    phone: z
      .string()
      .trim()
      .regex(/^[0-9+\-\s()]{7,20}$/, "Invalid phone number"),
    address: z.string().trim().min(5, "Address is too short").max(250),
    city: z.string().trim().min(2, "City is required").max(100),
    postalCode: z.string().trim().max(10).optional(),
  }),
  couponCode: z.string().trim().toUpperCase().max(30).optional(),
});

// Admins cannot set "paid" or "expired" by hand
const updateStatusSchema = z.object({
  status: z.enum(["processing", "shipped", "delivered", "cancelled"]),
  note: z.string().trim().max(200).optional(),
});

module.exports = { checkoutSchema, updateStatusSchema };