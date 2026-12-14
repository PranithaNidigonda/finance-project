export const APP_NAME = "FinSight AI";
export const CURRENCY = "INR";
export const LOCALE = "en-IN";

async function handle(res) {
  let data = null;
  try {
    data = await res.json();
  } catch {}

  if (!res.ok) {
    const err = new Error(data?.error?.message || "Something went wrong. Try again.");
    err.fields = data?.error?.fields || {};
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function sendJson(url, body, method = "POST") {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return handle(res);
}

/** Multipart upload. Don't set Content-Type; the browser adds the boundary. */
export async function sendForm(url, formData) {
  return handle(await fetch(url, { method: "POST", body: formData }));
}

export async function getJson(url, { signal } = {}) {
  return handle(await fetch(url, { cache: "no-store", signal }));
}