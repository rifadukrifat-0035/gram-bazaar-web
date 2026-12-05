import { errorLabel } from "@/lib/locale";
export { money } from "../../shared/format";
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
  if (["auth/login", "auth/register", "auth/logout"].includes(path)) {
    try {
      localStorage.setItem(
        "gram-auth-event",
        String(Date.now()) + Math.random(),
      );
    } catch {}
    window.dispatchEvent(new Event("gram-auth-updated"));
  }
  return body;
}
