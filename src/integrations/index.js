import { demoProvider } from "./demoProvider";

export function getAAProvider() {
  const mode = process.env.AA_MODE || "demo";
  if (mode === "demo") return demoProvider;
  throw new Error(`AA_MODE="${mode}" is not available yet. The real provider arrives in Phase 14.`);
}