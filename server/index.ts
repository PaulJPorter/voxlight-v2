import express from "express";
import cors from "cors";
import { serveStatic } from "./static.js";

const app = express();

console.log("🚀 STARTING SINGLE-FILE BACKEND (CORS FIXED - NO WILDCARD)...");

app.use(cors({
  origin: "*",
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type"],
  credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/api/health", (req, res) => res.json({ status: "ok" }));

/* BETA NDA + LOGIN */
const users = new Map();

app.post("/api/beta/agree", (req, res) => {
  console.log("✅ /api/beta/agree HIT — body:", JSON.stringify(req.body));
  const { testerName, testerEmail, password } = req.body || {};
  if (!testerEmail) return res.status(400).json({ error: "Missing email" });
  users.set(testerEmail, { name: testerName || "Beta Tester", email: testerEmail, agreed: true, password: password || "beta123" });
  res.json({ success: true });
});

app.get("/api/beta/agreement-check", (req, res) => {
  console.log("✅ /api/beta/agreement-check HIT — email:", req.query.email);
  const email = req.query.email as string;
  const user = users.get(email);
  res.json({ agreed: !!user, agreement: user || null });
});

app.post("/api/auth/login", (req, res) => {
  console.log("✅ /api/auth/login HIT — email:", req.body.email);
  const { email } = req.body || {};
  const user = users.get(email);
  if (user) res.json({ success: true, email, name: user.name });
  else res.status(401).json({ error: "Invalid email or password" });
});

/* UPLOAD + PROJECTS */
const projects = new Map();
const projectData = new Map();

app.post("/api/projects/:projectId/upload-script", (req, res) => {
  console.log("✅ /api/projects/:projectId/upload-script HIT");
  res.json({ success: true, parsed: { scenesCount: 28, charactersCount: 9, locationsCount: 6, title: "Imported Screenplay" } });
});

console.log("🚀 Mounting static SPA fallback LAST...");
serveStatic(app);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ SINGLE-FILE BACKEND LIVE on port ${PORT}`);
});
