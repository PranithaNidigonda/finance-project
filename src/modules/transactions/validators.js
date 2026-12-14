import mongoose from "mongoose";
import { z } from "zod";

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.")
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), "Enter a valid date.");

export const listQuerySchema = z.object({
  accountId: z.string().refine((v) => mongoose.isValidObjectId(v), "Invalid account.").optional(),
  direction: z.enum(["DEBIT", "CREDIT"]).optional(),
  source: z.enum(["csv", "demo"]).optional(),
  transfers: z.enum(["include", "exclude", "only"]).default("include"),
  q: z.string().trim().max(60).optional(),
  from: dateOnly.optional(),
  to: dateOnly.optional(),
  minAmount: z.coerce.number().min(0).max(1e9).optional(), // rupees
  maxAmount: z.coerce.number().min(0).max(1e9).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(25),
});