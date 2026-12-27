export class AppError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function badRequest(message: string, details?: unknown) {
  return new AppError(400, "bad_request", message, details);
}
export function unauthorized(message = "You must be signed in.") {
  return new AppError(401, "unauthorized", message);
}
export function forbidden(message = "You do not have permission to do this.") {
  return new AppError(403, "forbidden", message);
}
export function notFound(message = "Not found.") {
  return new AppError(404, "not_found", message);
}
export function conflict(message: string) {
  return new AppError(409, "conflict", message);
}
export function tooManyRequests(message = "Too many requests. Try again shortly.") {
  return new AppError(429, "rate_limited", message);
}
