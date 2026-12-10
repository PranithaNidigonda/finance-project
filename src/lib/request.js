/** Best-effort client IP. Only trustworthy behind a proxy you control. */
export function getClientIp(request) {
  const xff = request.headers.get("x-forwarded-for");
  return xff?.split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";
}

export function getUserAgent(request) {
  return request.headers.get("user-agent")?.slice(0, 300) || undefined;
}