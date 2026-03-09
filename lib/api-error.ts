import { NextResponse } from "next/server";

/**
 * Standard API error response shape.
 * All API routes MUST use this for error responses.
 */
export interface ApiError {
  error: {
    code: string;
    message: string;
    status: number;
  };
}

/**
 * Create a standardised JSON error response.
 * Automatically logs the error server-side.
 */
export function apiError(
  code: string,
  message: string,
  status: number
): NextResponse<ApiError> {
  // Server-side logging for all API errors
  const logLevel = status >= 500 ? "error" : "warn";
  console[logLevel](
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: logLevel.toUpperCase(),
      event: "api_error",
      code,
      message,
      status,
    })
  );

  return NextResponse.json(
    {
      error: {
        code,
        message,
        status,
      },
    },
    { status }
  );
}

/**
 * Common error responses used across multiple routes.
 */
export const ApiErrors = {
  unauthorized: () =>
    apiError("UNAUTHORIZED", "Authentication required.", 401),

  forbidden: (message = "You do not have permission to access this resource.") =>
    apiError("FORBIDDEN", message, 403),

  notFound: (resource = "Resource") =>
    apiError("NOT_FOUND", `${resource} not found.`, 404),

  badRequest: (message = "Invalid request.") =>
    apiError("BAD_REQUEST", message, 400),

  methodNotAllowed: (allowed: string[]) =>
    apiError(
      "METHOD_NOT_ALLOWED",
      `Allowed methods: ${allowed.join(", ")}`,
      405
    ),

  notImplemented: (feature = "This feature") =>
    apiError(
      "NOT_IMPLEMENTED",
      `${feature} is not yet available.`,
      501
    ),

  internal: (message = "An unexpected error occurred.") =>
    apiError("INTERNAL_ERROR", message, 500),

  serviceUnavailable: (message = "Service temporarily unavailable.") =>
    apiError("SERVICE_UNAVAILABLE", message, 503),
} as const;
