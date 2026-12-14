import { z } from "zod";

const col = z.number().int().min(0).max(200);

export const mappingSchema = z
  .object({
    dateFormat: z.enum(["DMY", "MDY", "YMD"]),
    date: col,
    description: col,
    amountMode: z.enum(["split", "signed", "typed"]),
    debit: col.nullish(),
    credit: col.nullish(),
    amount: col.nullish(),
    type: col.nullish(),
    balance: col.nullish(),
    reference: col.nullish(),
  })
  .superRefine((m, ctx) => {
    const need = (key, message) => {
      if (m[key] == null) ctx.addIssue({ code: "custom", path: [key], message });
    };
    if (m.amountMode === "split") {
      need("debit", "Choose the debit column.");
      need("credit", "Choose the credit column.");
    } else {
      need("amount", "Choose the amount column.");
      if (m.amountMode === "typed") need("type", "Choose the Dr/Cr column.");
    }
  });