import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ApiError } from "./errors";
import { connectDB } from "./db";

export const json = (data, init) => NextResponse.json(data, init);

const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"];

/** CSRF defence in depth (on top of SameSite=Lax cookies). */
function assertSameOrigin(request) {
  if (SAFE_METHODS.includes(request.method)) return;

  const site = request.headers.get("sec-fetch-site");
  if (site && !["same-origin", "none"].includes(site)) {
    throw new ApiError(403, "Cross-site request blocked.");
  }

  const origin = request.headers.get("origin");
  if (origin) {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    let originHost;
    try {
      originHost = new URL(origin).host;
    } catch {
      throw new ApiError(403, "Invalid origin.");
    }
    if (originHost !== host) throw new ApiError(403, "Cross-site request blocked.");
  }
}

export async function readJson(request) {
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, "Invalid request body.");
  }
}

export function apiHandler(handler) {
  return async (request, context) => {
    try {
      assertSameOrigin(request);
      await connectDB();
      return await handler(request, context);
    } catch (err) {
      if (err instanceof ZodError) {
        const fields = {};
        for (const issue of err.issues) {
          const key = issue.path.join(".") || "_form";
          if (!fields[key]) fields[key] = issue.message;
        }
        return json(
          { error: { message: "Check the highlighted fields.", fields } },
          { status: 400 }
        );
      }
      if (err instanceof ApiError) {
        return json(
          { error: { message: err.message, fields: err.fields } },
          { status: err.status }
        );
      }
      console.error("[api] unexpected error:", err);
      return json({ error: { message: "Something went wrong. Try again." } }, { status: 500 });
    }
  };
}