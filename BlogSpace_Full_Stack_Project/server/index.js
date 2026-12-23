import "dotenv/config";
import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import db from "./db.js";
import { requireAuth } from "./middleware.js";

if (!process.env.JWT_SECRET) {
  console.error("Missing JWT_SECRET. Copy .env.example to .env and set a secret.");
  process.exit(1);
}

const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json({ limit: "1mb" }));

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email });
const signToken = (u) => jwt.sign({ id: u.id, name: u.name }, process.env.JWT_SECRET, { expiresIn: "7d" });

app.get("/api/health", (_req, res) => res.json({ status: "ok", app: "BlogSpace API" }));

app.post("/api/auth/register", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    if (name.length < 2 || name.length > 50) return res.status(400).json({ error: "Name must be 2–50 characters." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Enter a valid email." });
    if (password.length < 8) return res.status(400).json({ error: "Password must be at least 8 characters." });
    const hash = await bcrypt.hash(password, 12);
    const result = db.prepare("INSERT INTO users (name,email,password_hash) VALUES (?,?,?)").run(name, email, hash);
    const user = db.prepare("SELECT id,name,email FROM users WHERE id=?").get(result.lastInsertRowid);
    res.status(201).json({ user, token: signToken(user) });
  } catch (e) {
    if (String(e.code).includes("SQLITE_CONSTRAINT")) return res.status(409).json({ error: "An account with this email already exists." });
    res.status(500).json({ error: "Could not create account." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const user = db.prepare("SELECT * FROM users WHERE email=?").get(email);
  if (!user || !(await bcrypt.compare(password, user.password_hash))) return res.status(401).json({ error: "Email or password is incorrect." });
  res.json({ user: publicUser(user), token: signToken(user) });
});

app.get("/api/posts", (_req, res) => {
  const posts = db.prepare(`
    SELECT p.id,p.title,p.content,p.created_at,p.updated_at,u.id AS author_id,u.name AS author,
    (SELECT COUNT(*) FROM comments c WHERE c.post_id=p.id) AS comment_count
    FROM posts p JOIN users u ON u.id=p.user_id ORDER BY p.created_at DESC
  `).all();
  res.json(posts);
});

app.get("/api/posts/:id", (req, res) => {
  const post = db.prepare(`
    SELECT p.id,p.title,p.content,p.created_at,p.updated_at,u.id AS author_id,u.name AS author
    FROM posts p JOIN users u ON u.id=p.user_id WHERE p.id=?
  `).get(req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found." });
  res.json(post);
});

app.post("/api/posts", requireAuth, (req, res) => {
  const title = String(req.body.title || "").trim();
  const content = String(req.body.content || "").trim();
  if (title.length < 3 || title.length > 120) return res.status(400).json({ error: "Title must be 3–120 characters." });
  if (content.length < 10 || content.length > 20000) return res.status(400).json({ error: "Content must be 10–20,000 characters." });
  const result = db.prepare("INSERT INTO posts (user_id,title,content) VALUES (?,?,?)").run(req.user.id, title, content);
  res.status(201).json(db.prepare("SELECT * FROM posts WHERE id=?").get(result.lastInsertRowid));
});

app.put("/api/posts/:id", requireAuth, (req, res) => {
  const post = db.prepare("SELECT * FROM posts WHERE id=?").get(req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found." });
  if (post.user_id !== req.user.id) return res.status(403).json({ error: "You can only edit your own posts." });
  const title = String(req.body.title || "").trim();
  const content = String(req.body.content || "").trim();
  if (title.length < 3 || title.length > 120 || content.length < 10 || content.length > 20000)
    return res.status(400).json({ error: "Please check the title and content lengths." });
  db.prepare("UPDATE posts SET title=?,content=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(title, content, post.id);
  res.json(db.prepare("SELECT * FROM posts WHERE id=?").get(post.id));
});

app.delete("/api/posts/:id", requireAuth, (req, res) => {
  const post = db.prepare("SELECT * FROM posts WHERE id=?").get(req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found." });
  if (post.user_id !== req.user.id) return res.status(403).json({ error: "You can only delete your own posts." });
  db.prepare("DELETE FROM posts WHERE id=?").run(post.id);
  res.json({ message: "Post deleted." });
});

app.get("/api/posts/:id/comments", (req, res) => {
  res.json(db.prepare(`
    SELECT c.id,c.content,c.created_at,u.id AS author_id,u.name AS author
    FROM comments c JOIN users u ON u.id=c.user_id WHERE c.post_id=? ORDER BY c.created_at ASC
  `).all(req.params.id));
});

app.post("/api/posts/:id/comments", requireAuth, (req, res) => {
  const post = db.prepare("SELECT id FROM posts WHERE id=?").get(req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found." });
  const content = String(req.body.content || "").trim();
  if (content.length < 1 || content.length > 1000) return res.status(400).json({ error: "Comment must be 1–1,000 characters." });
  const result = db.prepare("INSERT INTO comments (post_id,user_id,content) VALUES (?,?,?)").run(post.id, req.user.id, content);
  res.status(201).json(db.prepare(`
    SELECT c.id,c.content,c.created_at,u.id AS author_id,u.name AS author
    FROM comments c JOIN users u ON u.id=c.user_id WHERE c.id=?
  `).get(result.lastInsertRowid));
});

app.delete("/api/comments/:id", requireAuth, (req, res) => {
  const comment = db.prepare("SELECT * FROM comments WHERE id=?").get(req.params.id);
  if (!comment) return res.status(404).json({ error: "Comment not found." });
  if (comment.user_id !== req.user.id) return res.status(403).json({ error: "You can only delete your own comments." });
  db.prepare("DELETE FROM comments WHERE id=?").run(comment.id);
  res.json({ message: "Comment deleted." });
});

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`BlogSpace API running on http://localhost:${port}`));
