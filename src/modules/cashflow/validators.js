import { z } from "zod";
import { rupeesToPaise } from "@/lib/money";
import { INCOME_TYPES } from "./constants";

const positiveAmount = z
  .string()
  .trim()
  .transform((v) => v.replace(/[₹,\s]/g, ""))
  .refine((v) => /^\d{1,10}(\.\d{1,2})?$/.test(v), "Enter a valid amount, like 85000 or 85000.50.")
  .transform((v) => rupeesToPaise(v)) // integer paise
  .refine((p) => p > 0, "Amount must be more than zero.");

export const incomeSourceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter a name.")
    .max(60, "Name is too long.")
    .regex(/^[\p{L}\p{N} &'()\-.,]+$/u, "Use letters, numbers and basic punctuation only."),
  type: z.enum(INCOME_TYPES.map((t) => t.id)),
  expectedAmount: positiveAmount,
  expectedDay: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number(v) : null))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 31), "Enter a day from 1 to 31."),
  matchKey: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^[A-Z0-9 ]{1,60}$/.test(v), "Choose a merchant from the list."),
  matchName: z.string().trim().max(60).optional(),
  active: z.boolean().optional().default(true),
});