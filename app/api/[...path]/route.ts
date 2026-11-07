import { dispatchApiRequest } from "@/lib/api/handlers";
import { errorResponse, parseApiRequest } from "@/lib/api/request";
import { ensureRuntimeConfig } from "@/lib/config";
import { validateStartupConfig } from "@/lib/startup-config";
import { randomUUID } from "node:crypto";
import { requestEvent } from "@/lib/request-events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ path: string[] }> };

async function handler(req: Request, { params }: RouteContext) {
  const requestId = randomUUID(),
    started = performance.now();
  let route = "",
    response: Response;
  try {
    if (process.env.NODE_ENV === "production") validateStartupConfig();
    ensureRuntimeConfig();
    const parsed = await parseApiRequest(req, params);
    route = parsed.route;
    response = await dispatchApiRequest(req, parsed);
  } catch (error) {
    response = errorResponse(error);
  }
  response.headers.set("X-Request-ID", requestId);
  if (process.env.APP_LOG_EVENTS === "true")
    console.info(
      JSON.stringify(
        requestEvent(
          route,
          response.status,
          performance.now() - started,
          requestId,
        ),
      ),
    );
  return response;
}

export const GET = handler;
export const POST = handler;

export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
export const OPTIONS = handler;
