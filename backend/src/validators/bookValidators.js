const { z } = require("zod");

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID");

const createBookSchema = z.object({
  title: z.string().trim().min(1).max(200),
  author: z.string().trim().min(1).max(150),
  isbn: z.string().trim().max(20).optional(),
  description: z.string().trim().max(2000).optional(),
  price: z.number().int("Price must be in whole centavos").min(0),
  stock: z.number().int().min(0),
  category: objectId,
  imageUrl: z.string().trim().max(500).optional(),
  isActive: z.boolean().optional(),
  isPreOrder: z.boolean().optional(),
  releaseDate: z.coerce.date().optional(),
  courseCode: z.string().trim().max(20).optional(),
});

// Stock is changed only through the stock endpoint (so it is logged)
const updateBookSchema = createBookSchema.omit({ stock: true }).partial();

const stockSchema = z.object({
  newStock: z.number().int().min(0),
  reason: z.string().trim().min(3, "Reason is required").max(200),
});

module.exports = { createBookSchema, updateBookSchema, stockSchema };