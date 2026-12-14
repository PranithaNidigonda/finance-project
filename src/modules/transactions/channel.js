/** Guess the payment channel from a bank narration. */
export function detectChannel(narration) {
  const s = narration.toUpperCase();
  if (/\bUPI\b/.test(s)) return "UPI";
  if (/\bIMPS\b/.test(s)) return "IMPS";
  if (/\bNEFT\b/.test(s)) return "NEFT";
  if (/\bRTGS\b/.test(s)) return "RTGS";
  if (/\bATM\b|\bNWD\b|CASH WDL|CASH WITHDRAWAL/.test(s)) return "ATM";
  if (/\bPOS\b|\bECOM\b|\bCARD\b/.test(s)) return "CARD";
  if (/\bCHQ\b|\bCHEQUE\b|\bCLG\b/.test(s)) return "CHEQUE";
  if (/\bACH\b|\bECS\b|\bNACH\b|AUTOPAY|MANDATE/.test(s)) return "AUTOPAY";
  return "OTHER";
}

/** A UPI reference is a 12-digit number inside the narration. */
export function extractReference(narration) {
  return narration.match(/\b\d{12}\b/)?.[0];
}