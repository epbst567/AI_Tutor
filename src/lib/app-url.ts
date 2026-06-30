export function getAppUrl() {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const value = configured || "http://localhost:3000";
  const url = new URL(value);

  if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) {
    throw new Error("NEXT_PUBLIC_APP_URL must use HTTPS outside local development");
  }

  return url.origin;
}

