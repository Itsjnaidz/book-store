const { z } = require("zod");

const objectId = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID")
  .transform((s) => s.toLowerCase());

const itemSchema = z.object({
  bookId: objectId,
  requirement: z.enum(["required", "recommended"]).default("required"),
});

const baseSchema = z.object({
  courseCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9][A-Za-z0-9 \-]{1,19}$/, "Invalid course code")
    .transform((s) => s.toUpperCase()),
  courseTitle: z.string().trim().min(2, "Course title is too short").max(150),
  term: z.string().trim().min(2, "Term is required").max(30),
  instructor: z.string().trim().max(100).optional(),
  items: z.array(itemSchema).max(30).default([]),
});

const createCourseListSchema = baseSchema;
// When "items" is sent it replaces the whole item list
const updateCourseListSchema = baseSchema
  .omit({ items: true })
  .partial()
  .extend({
    items: z.array(itemSchema).max(30).optional(),
  });

const addToCartSchema = z.object({
  includeRecommended: z.boolean().optional(),
});

module.exports = { createCourseListSchema, updateCourseListSchema, addToCartSchema };