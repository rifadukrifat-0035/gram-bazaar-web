import { dispatchApiRequest } from "@/lib/api/handlers";
import { errorResponse, parseApiRequest } from "@/lib/api/request";
import { ensureRuntimeConfig } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ path: string[] }> };

async function handler(req: Request, { params }: RouteContext) {
  try {
    ensureRuntimeConfig();
    const parsed = await parseApiRequest(req, params);
    return await dispatchApiRequest(req, parsed);
  } catch (error) {
    return errorResponse(error);
  }
}

export const GET = handler;
export const POST = handler;

export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
export const OPTIONS = handler;
