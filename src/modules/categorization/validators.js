import { z } from "zod";

export const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter a name.")
    .max(40, "Name is too long.")
    .regex(/^[\p{L}\p{N} &'()\-.,]+$/u, "Use letters, numbers and basic punctuation only."),
  kind: z.enum(["expense", "income", "other"]),
});