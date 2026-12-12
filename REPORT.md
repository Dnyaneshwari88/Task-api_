# Implementation Report

## Approach & Architecture

The service is split into small CommonJS modules without external validation or auth libraries so the behavior stays easy to read and debug:

- `src/app.js` / `src/server.js`: Separates Express app configuration from `app.listen(...)` so integration tests can bind to an ephemeral port (`0`) without side effects.
- `src/data/store.js`: Holds tasks and demo users in memory and exposes plain CRUD functions.
- `src/routes/tasks.js` & `src/routes/auth.js`: Handle HTTP routing, parameter extraction, and status codes.
- `src/utils/validation.js` & `src/utils/token.js`: Input validation and HMAC-SHA256 token utilities.
- `src/middleware/auth.js` & `src/middleware/errorHandler.js`: Request authentication, role checks, 404 fallback, and centralized error formatting.

## Data Storage & ID Generation

Tasks are stored in a JavaScript array (`tasks`) with an incrementing integer counter (`nextId`).

- **Why an array with integer IDs:** For an in-memory collection without persistence, an array keeps insertion order intact for default sorting and makes `GET /tasks/:id` testing straightforward (`/tasks/1`, `/tasks/2`). A `Map<number, Task>` would give `O(1)` lookup by ID instead of `O(n)` `Array.prototype.find`, which would be the first change if the in-memory store needed to hold tens of thousands of items.
- **Why `nextId` only increments:** Deleting a task does not decrement or reuse old IDs, preventing stale references from accidentally matching newly created tasks.

## Filtering, Sorting, and Pagination Algorithm

`GET /tasks` applies transformations in a fixed pipeline: **filter -> sort -> paginate**.

1. **Filtering (`O(n)`):** Iterates over `tasks` once, checking optional `status`, `priority`, and case-insensitive substring matching (`search`) against `title` and `description`.
2. **Sorting (`O(k log k)` where `k` is the filtered count):** Copies the filtered array before sorting so the underlying store order is never mutated.
   - Numeric fields (`id`) compare directly.
   - `priority` maps `low -> 1`, `medium -> 2`, `high -> 3` instead of sorting alphabetically (since `"high" < "low" < "medium"` alphabetically is not priority order).
   - Text/timestamp fields (`title`, `status`, `createdAt`, `updatedAt`) use `localeCompare` (ISO-8601 UTC strings compare identically lexicographically and chronologically).
3. **Pagination (`O(limit)`):** Computes `totalPages = Math.ceil(total / limit)` and slices `[start, start + limit)`. Filtering and sorting before slicing guarantees `total` and `totalPages` reflect the matched subset rather than the full collection.

## Validation & Error Handling

- **Validation:** `validateTaskBody` trims `title` and `description`, enforces non-empty strings with length bounds, and checks `status` and `priority` against allowlists. `parseTaskId` uses `/^\d+$/` so malformed IDs (`abc`, `-1`, `1.5`) return `400` instead of falling through to `404`.
- **Update semantics:** `PUT /tasks/:id` requires `title` and `description`, while preserving existing `status` and `priority` if omitted rather than resetting them to defaults.
- **Error middleware:** Express 5 forwards synchronous and async exceptions to `errorHandler(err, req, res, next)`. Malformed JSON bodies from `express.json()` are caught via `err.type === 'entity.parse.failed'` and mapped to `400`, while unhandled errors return a generic `500` JSON response without exposing stack traces.

## Authentication & Authorization

Instead of pulling in `jsonwebtoken` or `bcrypt`, the project uses Node's built-in `node:crypto`:

- **Passwords:** Hashed with `crypto.scryptSync` and a per-user salt, verified using `crypto.timingSafeEqual` to avoid timing leaks.
- **Tokens:** Base64url-encoded JSON payload (`sub`, `username`, `role`, `exp`) signed with HMAC-SHA256. Signature verification also uses `crypto.timingSafeEqual`.
- **Authorization:**
  - `GET /tasks` and `GET /tasks/:id` are open for reading.
  - `POST /tasks` requires any valid Bearer token (`requireAuth`).
  - `PUT /tasks/:id` allows the task creator or an `admin` (`403` otherwise).
  - `DELETE /tasks/:id` is restricted to `admin` via `requireRole('admin')`.
