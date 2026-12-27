import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import { AppError, badRequest } from "./errors";
import { firstIssue } from "./validation";

export type RouteContext<T = Record<string, string>> = { params: Promise<T> };

/** Wraps a handler with consistent error handling. Never leaks internal errors. */
export function api<T>(handler: (req: NextRequest, ctx: T) => Promise<Response>) {
  return async (req: NextRequest, ctx: T): Promise<Response> => {
    try {
      const res = await handler(req, ctx);
      res.headers.set("Cache-Control", "no-store");
      return res;
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export function errorResponse(error: unknown): Response {
  if (error instanceof AppError) {
    return NextResponse.json(
      { error: { code: error.code, message: error.message, details: error.details ?? null } },
      { status: error.status },
    );
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: { code: "validation_error", message: firstIssue(error), details: error.issues } },
      { status: 400 },
    );
  }
  console.error("[ascend] Unhandled API error:", error);
  return NextResponse.json(
    { error: { code: "internal_error", message: "Something went wrong. Try again." } },
    { status: 500 },
  );
}

const MAX_JSON_BYTES = 200_000;

export async function readJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  const contentType = request.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw badRequest("Expected a JSON request body.");
  }
  const text = await request.text();
  if (text.length > MAX_JSON_BYTES) throw badRequest("Request body is too large.");
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw badRequest("Invalid JSON.");
  }
  return schema.parse(raw);
}

export function ok<T>(data: T, status = 200): Response {
  return NextResponse.json(data as object, { status });
}
