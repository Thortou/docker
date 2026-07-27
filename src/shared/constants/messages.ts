/**
 * User-facing response messages. Centralised so the API's voice stays
 * consistent and so wording changes are a one-line diff.
 */
export const Messages = {
  // Generic
  INTERNAL_ERROR: 'An unexpected error occurred. Please try again later.',
  NOT_FOUND: 'The requested resource was not found.',
  ROUTE_NOT_FOUND: 'The requested endpoint does not exist.',
  VALIDATION_FAILED: 'The request payload failed validation.',
  UNAUTHORIZED: 'Authentication is required to access this resource.',
  FORBIDDEN: 'You do not have permission to perform this action.',
  CONFLICT: 'The request conflicts with the current state of the resource.',

  // Auth
  MISSING_AUTH_HEADER: 'Authorization header is missing.',
  MALFORMED_AUTH_HEADER: 'Authorization header must be in the format "Bearer <token>".',
  INVALID_TOKEN: 'The provided token is invalid.',
  EXPIRED_TOKEN: 'The provided token has expired.',

  // Health
  HEALTHY: 'Service is healthy.',

  // Tasks
  TASK_CREATED: 'Task created successfully.',
  TASK_RETRIEVED: 'Task retrieved successfully.',
  TASKS_RETRIEVED: 'Tasks retrieved successfully.',
  TASK_UPDATED: 'Task updated successfully.',
  TASK_DELETED: 'Task deleted successfully.',
} as const;

export type MessageKey = keyof typeof Messages;
