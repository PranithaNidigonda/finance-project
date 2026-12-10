
import { AuditLog } from "./model";
import { getClientIp, getUserAgent } from "@/lib/request";

/**
 * Record a security-relevant event. Never throws, so a logging failure
 * can't break a login. NEVER put passwords, tokens or full emails in metadata.
 */
export async function audit(action, { userId = null, request = null, metadata = {} } = {}) {
  try {
    await AuditLog.create({
      action,
      userId,
      ip: request ? getClientIp(request) : undefined,
      userAgent: request ? getUserAgent(request) : undefined,
      metadata,
    });
  } catch (err) {
    console.error("[audit] failed to write log:", err.message);
  }
}
