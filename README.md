# Task API

RESTful API for managing tasks in memory, built with Node.js and Express.

## Features

- In-memory task storage with CRUD endpoints (`GET`, `POST`, `PUT`, `DELETE`)
- Input validation for request bodies, IDs, and query parameters
- Pagination, filtering (`status`, `priority`, `search`), and sorting (`sortBy`, `order`) on `GET /tasks`
- Bearer token authentication (`POST /auth/login`) and role/ownership authorization on write endpoints
- Centralized 404 and error handling (including malformed JSON payloads)

## Requirements

- Node.js 18+ (tested on Node 24)
- npm

## Running Locally

```bash
npm install
npm start
```

For development with auto-reload:

```bash
npm run dev
```

The server listens on `http://localhost:3000` by default (override with `PORT` and `TOKEN_SECRET` environment variables).

Run the test suite:

```bash
npm test
```

## Authentication

`GET /tasks` and `GET /tasks/:id` are public. `POST /tasks`, `PUT /tasks/:id`, and `DELETE /tasks/:id` require a Bearer token from `POST /auth/login`.

Demo accounts seeded in memory:

| Username | Password | Role  | Permissions |
| --- | --- | --- | --- |
| `admin` | `admin123` | `admin` | Create, update any task, delete any task |
| `user` | `user123` | `user` | Create tasks, update own tasks |

## API Reference

### Health Check

`GET /`

Response (`200 OK`):

```json
{
  "message": "Task API is running"
}
```

### Login

`POST /auth/login`

Request body:

```json
{
  "username": "admin",
  "password": "admin123"
}
```

Response (`200 OK`):

```json
{
  "token": "<signed-token>",
  "user": {
    "id": 1,
    "username": "admin",
    "role": "admin"
  }
}
```

Errors: `400 Bad Request` if fields are missing, `401 Unauthorized` if credentials do not match.

### List Tasks

`GET /tasks`

Optional query parameters:

- `page` (integer >= 1, default `1`)
- `limit` (integer 1-100, default `10`)
- `status` (`pending` | `in-progress` | `completed`)
- `priority` (`low` | `medium` | `high`)
- `search` (case-insensitive match against `title` and `description`)
- `sortBy` (`id` | `title` | `status` | `priority` | `createdAt` | `updatedAt`, default `id`)
- `order` (`asc` | `desc`, default `asc`)

Sample request:

```bash
curl "http://localhost:3000/tasks?status=pending&sortBy=priority&order=desc&page=1&limit=5"
```

Response (`200 OK`):

```json
{
  "data": [
    {
      "id": 3,
      "title": "Write API documentation",
      "description": "Document endpoints, status codes, and curl examples in README",
      "status": "pending",
      "priority": "low",
      "createdBy": "user",
      "createdAt": "2026-12-12T08:00:00.000Z",
      "updatedAt": "2026-12-12T08:00:00.000Z"
    }
  ],
  "pagination": {
    "total": 1,
    "page": 1,
    "limit": 5,
    "totalPages": 1
  }
}
```

### Get Task by ID

`GET /tasks/:id`

Sample request:

```bash
curl http://localhost:3000/tasks/1
```

Response (`200 OK`):

```json
{
  "data": {
    "id": 1,
    "title": "Set up Express server",
    "description": "Initialize Express app with JSON body parsing and health check route",
    "status": "completed",
    "priority": "high",
    "createdBy": "admin",
    "createdAt": "2026-12-10T09:00:00.000Z",
    "updatedAt": "2026-12-10T09:30:00.000Z"
  }
}
```

Errors: `400 Bad Request` if `id` is not a positive integer, `404 Not Found` if no task matches.

### Create Task

`POST /tasks` (requires Bearer token)

Request body (`title` and `description` required; `status` defaults to `pending`, `priority` defaults to `medium`):

```bash
curl -X POST http://localhost:3000/tasks \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"title":"Implement pagination","description":"Add page and limit query params","priority":"high"}'
```

Response (`201 Created`):

```json
{
  "data": {
    "id": 4,
    "title": "Implement pagination",
    "description": "Add page and limit query params",
    "status": "pending",
    "priority": "high",
    "createdBy": "admin",
    "createdAt": "2026-12-12T17:10:00.000Z",
    "updatedAt": "2026-12-12T17:10:00.000Z"
  }
}
```

### Update Task

`PUT /tasks/:id` (requires Bearer token; owner or `admin` role)

Request body (`title` and `description` required; `status` and `priority` keep existing values if omitted):

```bash
curl -X PUT http://localhost:3000/tasks/4 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"title":"Implement pagination","description":"Add page and limit query params","status":"completed"}'
```

Response (`200 OK`):

```json
{
  "data": {
    "id": 4,
    "title": "Implement pagination",
    "description": "Add page and limit query params",
    "status": "completed",
    "priority": "high",
    "createdBy": "admin",
    "createdAt": "2026-12-12T17:10:00.000Z",
    "updatedAt": "2026-12-12T17:12:00.000Z"
  }
}
```

Errors: `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`.

### Delete Task

`DELETE /tasks/:id` (requires Bearer token with `admin` role)

```bash
curl -X DELETE http://localhost:3000/tasks/4 \
  -H "Authorization: Bearer <admin-token>"
```

Response (`200 OK`):

```json
{
  "message": "Task deleted",
  "data": {
    "id": 4,
    "title": "Implement pagination",
    "description": "Add page and limit query params",
    "status": "completed",
    "priority": "high",
    "createdBy": "admin",
    "createdAt": "2026-12-12T17:10:00.000Z",
    "updatedAt": "2026-12-12T17:12:00.000Z"
  }
}
```

Errors: `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`.

## Status Codes

| Code | Meaning |
| --- | --- |
| `200` | Request succeeded |
| `201` | Task created |
| `400` | Validation failure, invalid ID, or malformed JSON |
| `401` | Missing, invalid, or expired token / wrong credentials |
| `403` | Authenticated user lacks required role or ownership |
| `404` | Task or route does not exist |
| `500` | Unexpected server error |
