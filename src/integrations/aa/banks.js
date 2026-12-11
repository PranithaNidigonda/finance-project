// Fictional banks for demo mode. Real banks arrive with the real AA provider.
export const DEMO_BANKS = [
  { id: "demo-sunrise", name: "Sunrise Bank (Demo)" },
  { id: "demo-lakeview", name: "Lakeview Bank (Demo)" },
  { id: "demo-deccan", name: "Deccan Small Finance Bank (Demo)" },
  { id: "demo-metro", name: "Metro Savings Bank (Demo)" },
  { id: "demo-ganga", name: "Ganga Co-operative Bank (Demo)" },
];

export const getDemoBank = (id) => DEMO_BANKS.find((b) => b.id === id);