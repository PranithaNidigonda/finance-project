import { z } from "zod";
import { rupeesToPaise } from "@/lib/money";

// Accepts "25000", "25,000.50", "₹25,000", "-1200". Converts to integer paise.
const amount = z
  .string()
  .trim()
  .transform((v) => v.replace(/[₹,\s]/g, ""))
  .refine((v) => /^-?\d{1,10}(\.\d{1,2})?$/.test(v), "Enter a valid amount, like 25000 or 25000.50.")
  .transform((v) => rupeesToPaise(v));

export const manualAccountSchema = z.object({
  bankName: z
    .string()
    .trim()
    .min(2, "Enter your bank's name.")
    .max(80, "Bank name is too long.")
    .regex(/^[\p{L}\p{N} .,&'()\-]+$/u, "Use letters, numbers and basic punctuation only."),
  accountType: z.enum(["SAVINGS", "CURRENT"]),
  last4: z.string().trim().regex(/^\d{4}$/, "Enter exactly 4 digits."),
  holderName: z.string().trim().min(2, "Enter the account holder's name.").max(80, "Name is too long."),
  balance: amount, // output is integer paise
});