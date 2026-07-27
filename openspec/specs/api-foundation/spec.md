# API Foundation Specification

## Purpose

Cross-cutting HTTP application foundation: validated environment configuration, the two response envelopes, centralized error handling, structured request logging, the health endpoint, and versioned route mounting.

## Requirements

### Requirement: Validated environment configuration

The system SHALL load configuration exclusively from environment variables through a single typed config module, validating them with Zod at startup. Required variables are `DATABASE_URL`, `JWT_SECRET`, and `PORT`; optional variables are `NODE_ENV` (default `development`) and `LOG_LEVEL` (default `info`). No other module may read `process.env` directly.

#### Scenario: All required variables present

- **WHEN** the process starts with valid `DATABASE_URL`, `JWT_SECRET`, and `PORT` set
- **THEN** the config module exposes a frozen, fully typed configuration object and the server starts

#### Scenario: A required variable is missing or malformed

- **WHEN** the process starts with `DATABASE_URL` absent or `PORT` set to a non-numeric value
- **THEN** startup fails before the HTTP listener binds, and the process exits with a non-zero code after logging every failing variable and its reason

#### Scenario: Weak JWT secret

- **WHEN** `JWT_SECRET` is shorter than 32 characters
- **THEN** startup fails with a validation error naming `JWT_SECRET`

### Requirement: Uniform success response envelope

Every successful HTTP response with a body SHALL use the envelope `{ "success": true, "message": string, "data": object }`. Handlers MUST produce this envelope through a shared helper rather than constructing it inline.

#### Scenario: Resource returned successfully

- **WHEN** a request succeeds and returns a resource
- **THEN** the response body is `{ "success": true, "message": "<human readable message>", "data": { ... } }` with an appropriate 2xx status

#### Scenario: Collection returned successfully

- **WHEN** a request returns a list of resources
- **THEN** `data` contains both the item array and pagination metadata

### Requirement: Uniform failure response envelope

Every failed HTTP response SHALL use the envelope `{ "success": false, "message": string, "errors": array }`. The `errors` array SHALL be empty when no field-level detail applies, and otherwise contain entries identifying the offending field and the reason.

#### Scenario: Validation failure

- **WHEN** a request body fails Zod validation
- **THEN** the response is HTTP 422 with `success: false` and one `errors` entry per invalid field, each naming the field path and message

#### Scenario: Failure with no field detail

- **WHEN** a requested resource does not exist
- **THEN** the response is HTTP 404 with `success: false`, a descriptive `message`, and `errors: []`

### Requirement: Centralized error handling

The application SHALL handle all errors in one place. Domain and application code raise typed errors deriving from a shared `AppError` carrying an HTTP status, a machine-readable code, and optional field details; the error middleware maps them to the failure envelope. Unrecognized errors SHALL be treated as HTTP 500.

#### Scenario: Known application error

- **WHEN** a use case throws an error deriving from `AppError`
- **THEN** the middleware responds with that error's status, message, and details, and no stack trace appears in the response body

#### Scenario: Unexpected error

- **WHEN** a handler throws an error that does not derive from `AppError`
- **THEN** the middleware logs the full error with its stack and responds with HTTP 500 and a generic message that does not leak internal details

#### Scenario: Unmatched route

- **WHEN** a request targets a path that no route handles
- **THEN** the response is HTTP 404 in the failure envelope

### Requirement: Structured request logging

The system SHALL emit structured logs through a shared logger with level filtering driven by `LOG_LEVEL`. Each inbound request SHALL be assigned a request id (reusing an inbound `x-request-id` header when present) that is echoed on the response and attached to every log line for that request.

#### Scenario: Request completes

- **WHEN** a request finishes
- **THEN** one structured log entry records method, path, status code, duration in milliseconds, and request id

#### Scenario: Inbound request id supplied

- **WHEN** a request arrives with an `x-request-id` header
- **THEN** that value is reused as the request id and returned in the response headers

### Requirement: Health endpoint

The application SHALL expose `GET /health` that reports service liveness without requiring authentication.

#### Scenario: Service is running

- **WHEN** `GET /health` is called
- **THEN** the response is HTTP 200 with the success envelope containing status and uptime

### Requirement: Versioned route mounting

Feature modules SHALL expose their routes as self-contained routers mounted by the application under the `/api/v1` prefix. Adding a module MUST NOT require editing existing modules.

#### Scenario: Tasks routes are reachable

- **WHEN** the tasks module router is mounted
- **THEN** its endpoints are served under `/api/v1/tasks`
