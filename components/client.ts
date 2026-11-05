import { errorLabel } from "@/lib/locale";
export { money } from "@/lib/format";
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function api(path: string, data?: any) {
  const r = await fetch(
    "/api/" + path,
    data === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
  );
  const body = await r.json();
  if (!r.ok)
    throw new ApiError(
      errorLabel(
        body.error || "Request failed",
        location.pathname.startsWith("/en") ||
          location.pathname.startsWith("/admin")
          ? "en"
          : "bn",
      ),
      r.status,
    );
  return body;
}
