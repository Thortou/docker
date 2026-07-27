# Authentication Specification

## Purpose

JWT-based authentication: token signing and verification, a route-attachable authentication guard, and the modularity constraints that keep auth removable.

## Requirements

### Requirement: JWT token service

The system SHALL provide a token service that signs and verifies JSON Web Tokens using `JWT_SECRET` with the HS256 algorithm. Tokens SHALL carry a subject claim, an issued-at claim, and an expiry claim. The service SHALL be a plain injectable class with no dependency on Hono.

#### Scenario: Token is signed and verified

- **WHEN** a payload is signed and the resulting token is verified with the same secret
- **THEN** verification returns the original claims

#### Scenario: Tampered token

- **WHEN** a token whose signature does not match the secret is verified
- **THEN** verification fails with an unauthorized error rather than returning claims

#### Scenario: Expired token

- **WHEN** a token whose `exp` claim is in the past is verified
- **THEN** verification fails with an unauthorized error identifying expiry as the reason

### Requirement: Route-attachable authentication guard

The system SHALL provide JWT middleware that can be attached to individual routes or routers rather than being globally forced. When applied, it SHALL read the bearer token from the `Authorization` header, verify it, and place the authenticated principal on the request context under a typed key.

#### Scenario: Valid bearer token

- **WHEN** a request to a guarded route carries a valid `Authorization: Bearer <token>` header
- **THEN** the request proceeds and the handler can read the typed authenticated principal from the context

#### Scenario: Missing or malformed header

- **WHEN** a request to a guarded route has no `Authorization` header or one not in `Bearer <token>` form
- **THEN** the response is HTTP 401 in the failure envelope and the handler never runs

#### Scenario: Invalid token

- **WHEN** a request to a guarded route carries a token that fails verification
- **THEN** the response is HTTP 401 in the failure envelope

#### Scenario: Unguarded route unaffected

- **WHEN** a request targets a route the guard is not attached to
- **THEN** no token is required and the request proceeds

### Requirement: Authentication is modular

Authentication SHALL be self-contained under `src/shared` (or its own module) so that it can be attached, replaced, or removed without editing feature use cases, domain code, or repositories.

#### Scenario: Guard removed from a router

- **WHEN** the auth middleware is detached from the tasks router
- **THEN** the tasks module compiles and its tests pass unchanged

#### Scenario: Auth errors use the standard envelope

- **WHEN** authentication fails for any reason
- **THEN** the response body is the standard failure envelope produced by the centralized error handler, not an ad-hoc shape
