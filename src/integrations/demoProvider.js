import crypto from "crypto";
import { DEMO_BANKS, getDemoBank } from "./aa/banks";

/**
 * Provider contract (the real provider must implement the same shape):
 *   id, isDemo, listBanks(), fetchAccounts({ bankId }) -> [{ providerAccountRef, accountType, last4, balancePaise }]
 */
export const demoProvider = {
  id: "demo",
  isDemo: true,

  listBanks() {
    return DEMO_BANKS;
  },

  /** Simulates the accounts a bank shares after the user approves consent. */
  async fetchAccounts({ bankId }) {
    if (!getDemoBank(bankId)) throw new Error(`Unknown demo bank: ${bankId}`);
    const last4 = String(crypto.randomInt(0, 10000)).padStart(4, "0");
    const rupees = crypto.randomInt(5_000, 400_000);
    const balancePaise = rupees * 100 + crypto.randomInt(0, 100); // integer paise
    return [
      {
        providerAccountRef: `demo-${crypto.randomUUID()}`,
        accountType: "SAVINGS",
        last4,
        balancePaise,
      },
    ];
  },
};