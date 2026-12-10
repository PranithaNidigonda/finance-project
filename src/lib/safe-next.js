
export function safeNext(value, fallback = "/dashboard") {
  if (
    typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.startsWith("/\\") &&
    !value.startsWith("/api")
  ) {
    return value;
  }
  return fallback;
}
