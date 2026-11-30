const { z } = require("zod");

const baseCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(3, "Code is too short")
    .max(30)
    .regex(/^[A-Z0-9_-]+$/, "Use letters, numbers, - or _ only"),
  type: z.enum(["percentage", "fixed"]),
  value: z.number().int("Value must be a whole number").min(1),
  minSpend: z.number().int().min(0).optional(),
  expiresAt: z.coerce.date().optional(),
  usageLimit: z.number().int().min(1).nullable().optional(),
  perCustomerLimit: z.number().int().min(1).optional(),
  isActive: z.boolean().optional(),
});

const percentRule = {
  check: (d) => !(d.type === "percentage" && d.value !== undefined && d.value > 100),
  options: { message: "Percentage cannot exceed 100", path: ["value"] },
};

const createCouponSchema = baseCouponSchema.refine(percentRule.check, percentRule.options);
const updateCouponSchema = baseCouponSchema
  .partial()
  .refine(percentRule.check, percentRule.options);

const validateCouponSchema = z.object({
  code: z.string().trim().toUpperCase().min(1, "Code is required").max(30),
});

module.exports = { createCouponSchema, updateCouponSchema, validateCouponSchema };