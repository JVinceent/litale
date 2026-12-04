/**
 * An error the client is meant to understand: the HTTP status, a stable `code` it can act on,
 * a message in plain words and, optionally, data that helps the person recover.
 */
export function appError(statusCode, code, message, details) {
  return Object.assign(new Error(message), { statusCode, code, ...(details ? { details } : {}) });
}
