export const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_ROWS = 5000;

export const DATE_FORMATS = {
  DMY: { label: "Day / Month / Year (31/12/2026)", order: ["d", "m", "y"] },
  MDY: { label: "Month / Day / Year (12/31/2026)", order: ["m", "d", "y"] },
  YMD: { label: "Year-Month-Day (2026-12-31)", order: ["y", "m", "d"] },
};

export const AMOUNT_MODES = [
  { id: "split", label: "Separate debit and credit columns" },
  { id: "signed", label: "One amount column (negative = money out)" },
  { id: "typed", label: "One amount column plus a Dr/Cr column" },
];