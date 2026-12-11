import { z } from "zod";
import { DEMO_BANKS } from "@/integrations/aa/banks";
import { PURPOSES, DURATION_OPTIONS, RANGE_OPTIONS, MAX_BANKS_PER_REQUEST } from "./constants";

const oneOf = (values) => z.number().refine((n) => values.includes(n), "Choose a listed option.");

export const requestConsentSchema = z.object({
  bankIds: z
    .array(z.enum(DEMO_BANKS.map((b) => b.id)))
    .min(1, "Select at least one bank.")
    .max(MAX_BANKS_PER_REQUEST, `Select up to ${MAX_BANKS_PER_REQUEST} banks at a time.`)
    .refine((ids) => new Set(ids).size === ids.length, "Each bank can be selected once."),
  purpose: z.enum(PURPOSES),
  durationMonths: oneOf(DURATION_OPTIONS),
  dataRangeMonths: oneOf(RANGE_OPTIONS),
});