import { NextResponse } from "next/server";
import { z } from "zod";

export type ApiRequest = {
  path: string[];
  route: string;
  mut: boolean;
  body: any;
  url: URL;
};

export const json = (data: any, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function parseApiRequest(
  req: Request,
  params: Promise<{ path: string[] }>,
): Promise<ApiRequest> {
  const path = (await params).path;
  const route = path.join("/");
  const url = new URL(req.url);
  const mut = req.method !== "GET";
  const maxBody = route === "admin/media" ? 3000000 : 100000;

  if (mut) {
    const origin = req.headers.get("origin");
    const forwardedProtocol =
      req.headers.get("x-forwarded-proto")?.split(",")[0].trim() ||
      url.protocol.replace(":", "");
    const hostOrigin = req.headers.get("host")
      ? `${forwardedProtocol}://${req.headers.get("host")}`
      : "";
    if (!origin || ![url.origin, hostOrigin].includes(origin))
      throw new Error("Forbidden");
    if (!req.headers.get("content-type")?.includes("application/json"))
      throw new Error("Invalid content type");
    if (Number(req.headers.get("content-length") || 0) > maxBody)
      throw new Error("Request too large");
  }

  let body: any = {};
  if (mut) {
    const raw = await req.text();
    if (raw.length > maxBody) throw new Error("Request too large");
    body = JSON.parse(raw);
  }
  return { path, route, mut, body, url };
}

export function errorResponse(error: unknown) {
  const e = error as any;
  const msg = e?.message || "Request failed";
  const status =
    msg === "Forbidden"
      ? 403
      : msg === "Too many requests"
        ? 429
        : e instanceof z.ZodError
          ? 400
          : 400;
  return json(
    {
      error:
        e instanceof z.ZodError
          ? "Invalid fields / তথ্য সঠিকভাবে পূরণ করুন"
          : /duplicate key|relation |connect |ENOENT|syntax error/i.test(msg)
            ? "Server configuration or data conflict"
            : msg,
    },
    status,
  );
}
