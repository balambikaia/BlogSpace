# BlogSpace — Full-stack Blog Platform

A beginner-friendly full-stack blogging app with user registration/login, posts, comments, and REST APIs.

## Stack
- Frontend: React + Vite
- Backend: Node.js + Express
- Database: SQLite (`better-sqlite3`)
- Authentication: JWT + bcrypt

## Requirements
- Node.js 18+
- npm

## Run locally

### 1. Start the backend
```bash
cd server
npm install
cp .env.example .env
npm run dev
```
The API runs at `http://localhost:5000`. SQLite database is created automatically in `server/data/blogspace.db`.

### 2. Start the frontend
Open a second terminal:
```bash
cd client
npm install
npm run dev
```
Open the URL Vite prints (usually `http://localhost:5173`).

## Main API routes
| Method | Route | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create account |
| POST | `/api/auth/login` | Public | Log in |
| GET | `/api/posts` | Public | List posts |
| GET | `/api/posts/:id` | Public | Read a post |
| POST | `/api/posts` | Logged in | Create a post |
| PUT | `/api/posts/:id` | Author | Edit a post |
| DELETE | `/api/posts/:id` | Author | Delete a post |
| GET | `/api/posts/:id/comments` | Public | List comments |
| POST | `/api/posts/:id/comments` | Logged in | Add a comment |
| DELETE | `/api/comments/:id` | Comment author | Delete a comment |

## Notes
- This is a learning project, not production-hardened.
- Keep your `.env` secret. Do not commit it.
- For a public deployment, use a strong JWT secret, HTTPS, rate limiting, input validation, and a managed database.
