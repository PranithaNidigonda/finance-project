import mongoose from "mongoose";
import { z } from "zod";

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.")
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), "Enter a valid date.");

export const listQuerySchema = z.object({
  accountId: z.string().refine((v) => mongoose.isValidObjectId(v), "Invalid account.").optional(),
  direction: z.enum(["DEBIT", "CREDIT"]).optional(),
  source: z.enum(["csv", "demo", "cash"]).optional(),
  category: z.string().trim().max(100).optional(),
  transfers: z.enum(["include", "exclude", "only"]).default("include"),
  q: z.string().trim().max(60).optional(),
  from: dateOnly.optional(),
  to: dateOnly.optional(),
  minAmount: z.coerce.number().min(0).max(1e9).optional(), // rupees
  maxAmount: z.coerce.number().min(0).max(1e9).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(25),
});

export const cashEntrySchema = z.object({
  direction: z.enum(["DEBIT", "CREDIT"]),
  amount: z.coerce
    .number()
    .positive("Enter an amount greater than zero.")
    .max(1e9, "Amount is too large.")
    .transform((rupees) => Math.round(rupees * 100)),
  date: dateOnly,
  description: z.string().trim().min(1, "Enter a description.").max(120, "Description is too long."),
  category: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((category) => category || undefined),
});

export const categoryChangeSchema = z.object({
  category: z.string().trim().min(1, "Choose a category."),
  applyToSimilar: z.boolean().default(false),
});