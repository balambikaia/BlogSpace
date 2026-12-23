import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BookOpen, Feather, MessageCircle, Plus, Search, X, ArrowLeft, LogOut, UserRound, Trash2, Edit3 } from "lucide-react";
import "./style.css";

const API = "http://localhost:5000/api";
const request = async (path, options = {}, token = "") => {
  const res = await fetch(API + path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
};
const date = (value) => new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
const excerpt = (s) => s.length > 190 ? s.slice(0, 190).trim() + "…" : s;

function App() {
  const [posts, setPosts] = useState([]);
  const [selected, setSelected] = useState(null);
  const [comments, setComments] = useState([]);
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem("bs_user") || "null"));
  const [token, setToken] = useState(() => localStorage.getItem("bs_token") || "");
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadPosts = async () => { try { setPosts(await request("/posts")); } catch (e) { setError(e.message); } };
  useEffect(() => { loadPosts(); }, []);
  const openPost = async (post) => {
    try { const full = await request(`/posts/${post.id}`); setSelected(full); setComments(await request(`/posts/${post.id}/comments`)); }
    catch (e) { setError(e.message); }
  };
  const signOut = () => { localStorage.removeItem("bs_token"); localStorage.removeItem("bs_user"); setToken(""); setUser(null); };
  const submitAuth = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    const form = new FormData(e.currentTarget);
    const body = Object.fromEntries(form.entries());
    try {
      const data = await request(`/auth/${authMode}`, { method: "POST", body: JSON.stringify(body) });
      setUser(data.user); setToken(data.token); localStorage.setItem("bs_user", JSON.stringify(data.user)); localStorage.setItem("bs_token", data.token); setAuthOpen(false);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const savePost = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      await request(editing ? `/posts/${editing.id}` : "/posts", { method: editing ? "PUT" : "POST", body: JSON.stringify(body) }, token);
      setEditorOpen(false); setEditing(null); await loadPosts();
      if (selected) { const fresh = await request(`/posts/${selected.id}`).catch(() => null); setSelected(fresh); }
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const deletePost = async (id) => {
    if (!confirm("Delete this post? This also deletes its comments.")) return;
    try { await request(`/posts/${id}`, { method: "DELETE" }, token); setSelected(null); await loadPosts(); }
    catch (e) { setError(e.message); }
  };
  const addComment = async (e) => {
    e.preventDefault(); const form = e.currentTarget; const content = new FormData(form).get("content");
    try { const c = await request(`/posts/${selected.id}/comments`, { method: "POST", body: JSON.stringify({ content }) }, token); setComments([...comments, c]); form.reset(); await loadPosts(); }
    catch (e) { setError(e.message); }
  };
  const deleteComment = async (id) => {
    try { await request(`/comments/${id}`, { method: "DELETE" }, token); setComments(comments.filter(c => c.id !== id)); await loadPosts(); }
    catch (e) { setError(e.message); }
  };
  const visible = posts.filter(p => `${p.title} ${p.content} ${p.author}`.toLowerCase().includes(query.toLowerCase()));

  return <div className="app-shell">
    <header className="topbar">
      <button className="brand" onClick={() => setSelected(null)}><span className="brand-mark"><Feather size={19}/></span> blogspace<span className="brand-dot">.</span></button>
      <div className="top-actions">
        {user ? <><span className="welcome"><UserRound size={15}/> {user.name}</span><button className="text-btn" onClick={signOut}><LogOut size={15}/> Sign out</button></> : <button className="text-btn" onClick={() => {setAuthMode("login");setAuthOpen(true);}}>Log in</button>}
        <button className="primary-btn small" onClick={() => user ? (setEditing(null),setEditorOpen(true)) : setAuthOpen(true)}><Plus size={16}/> Write a post</button>
      </div>
    </header>

    <main>
      {error && <div className="notice"><span>{error}</span><button onClick={() => setError("")}><X size={16}/></button></div>}
      {selected ? <section className="article-view">
        <button className="back-link" onClick={() => setSelected(null)}><ArrowLeft size={16}/> All stories</button>
        <div className="article-meta"><span className="eyebrow">A BLOGSPACE STORY</span><span>{date(selected.created_at)}</span></div>
        <h1>{selected.title}</h1>
        <div className="byline"><div className="avatar">{selected.author?.[0]?.toUpperCase()}</div><span>Written by <b>{selected.author}</b></span></div>
        <div className="article-content">{selected.content}</div>
        {user?.id === selected.author_id && <div className="owner-actions"><button className="outline-btn" onClick={() => {setEditing(selected);setEditorOpen(true);}}><Edit3 size={15}/> Edit story</button><button className="danger-btn" onClick={() => deletePost(selected.id)}><Trash2 size={15}/> Delete</button></div>}
        <div className="comments-area"><div className="section-heading"><h2>Conversation</h2><span>{comments.length} comments</span></div>
          {user ? <form className="comment-form" onSubmit={addComment}><textarea name="content" placeholder="Add something thoughtful…" maxLength="1000" required/><button className="primary-btn" type="submit">Post comment <ArrowLeft size={15}/></button></form> : <p className="muted">Log in to join the conversation.</p>}
          <div className="comment-list">{comments.map(c => <div className="comment" key={c.id}><div className="avatar pale">{c.author?.[0]?.toUpperCase()}</div><div className="comment-body"><div className="comment-head"><b>{c.author}</b><span>{date(c.created_at)}</span>{user?.id === c.author_id && <button className="icon-btn" onClick={() => deleteComment(c.id)} aria-label="Delete comment"><Trash2 size={14}/></button>}</div><p>{c.content}</p></div></div>)}</div>
        </div>
      </section> : <>
        <section className="hero"><div className="hero-copy"><span className="eyebrow">A LITTLE SPACE FOR BIG IDEAS</span><h1>Stories make<br/><i>us human.</i></h1><p>A place to think out loud, share what matters, and find your people through words.</p><button className="hero-link" onClick={() => user ? setEditorOpen(true) : setAuthOpen(true)}>Share your first story <span>↗</span></button></div><div className="hero-art"><div className="art-paper"><span className="paper-kicker">THE DAILY NOTE</span><span className="paper-line long"/><span className="paper-line"/><span className="paper-line short"/><div className="paper-scribble">ideas<br/>in bloom.</div><span className="paper-stamp">VOL. 01</span></div><div className="art-sun"/><div className="art-caption">COLLECT MOMENTS<br/>NOT THINGS —</div></div></section>
        <section className="feed-section"><div className="feed-top"><div><span className="eyebrow">THE READING ROOM</span><h2>Fresh perspectives</h2></div><label className="search-box"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search stories"/></label></div>
          {visible.length ? <div className="post-grid">{visible.map((p,i) => <article className="post-card" key={p.id}><div className={`card-art art-${i%4}`}><span>{["FIELD NOTES","PERSONAL ESSAY","LIFE & CULTURE","ON CREATIVITY"][i%4]}</span><b>{["01","02","03","04"][i%4]}</b></div><div className="post-card-body"><div className="post-meta">{date(p.created_at)} <span>·</span> by {p.author}</div><button className="post-title" onClick={() => openPost(p)}>{p.title}</button><p>{excerpt(p.content)}</p><div className="card-bottom"><button onClick={() => openPost(p)}>Read story <span>↗</span></button><span className="comment-count"><MessageCircle size={14}/> {p.comment_count}</span></div></div></article>)}</div> : <div className="empty"><BookOpen size={30}/><h3>No stories just yet.</h3><p>Be the first to put an idea into words.</p><button className="primary-btn" onClick={() => user ? setEditorOpen(true) : setAuthOpen(true)}>Write a story</button></div>}
        </section>
      </>}
    </main>
    <footer><span>blogspace<span className="brand-dot">.</span></span><p>Made for the love of words.</p><span>© 2026</span></footer>

    {authOpen && <div className="modal-backdrop" onMouseDown={e => e.target===e.currentTarget && setAuthOpen(false)}><div className="modal"><button className="modal-close" onClick={() => setAuthOpen(false)}><X/></button><span className="eyebrow">WELCOME TO BLOGSPACE</span><h2>{authMode === "login" ? "Good to see you." : "Make yourself at home."}</h2><p className="muted">{authMode === "login" ? "Log in to continue reading and writing." : "Create an account and share your perspective."}</p><form onSubmit={submitAuth} className="stack-form">{authMode === "register" && <label>Your name<input name="name" placeholder="What should we call you?" required minLength="2"/></label>}<label>Email address<input type="email" name="email" placeholder="you@example.com" required/></label><label>Password<input type="password" name="password" placeholder="At least 8 characters" minLength="8" required/></label><button className="primary-btn full" disabled={busy}>{busy ? "Please wait…" : authMode === "login" ? "Log in" : "Create account"}</button></form><p className="switch-auth">{authMode === "login" ? "New around here?" : "Already have an account?"} <button onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}>{authMode === "login" ? "Create an account" : "Log in"}</button></p></div></div>}
    {editorOpen && <div className="modal-backdrop" onMouseDown={e => e.target===e.currentTarget && (setEditorOpen(false),setEditing(null))}><div className="modal editor-modal"><button className="modal-close" onClick={() => {setEditorOpen(false);setEditing(null);}}><X/></button><span className="eyebrow">YOUR WORDS, YOUR SPACE</span><h2>{editing ? "Edit your story" : "Start a story."}</h2><p className="muted">Write something worth sharing.</p><form onSubmit={savePost} className="stack-form"><label>Story title<input name="title" defaultValue={editing?.title || ""} placeholder="Give your story a title…" required minLength="3" maxLength="120"/></label><label>Your story<textarea name="content" defaultValue={editing?.content || ""} placeholder="It all starts with a thought…" required minLength="10" maxLength="20000" rows="10"/></label><button className="primary-btn full" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Publish story"}</button></form></div></div>}
  </div>;
}

createRoot(document.getElementById("root")).render(<App/>);
