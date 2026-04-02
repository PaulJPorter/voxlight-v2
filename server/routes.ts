import express from "express";

const router = express.Router();
console.log("✅ Routes module loaded");

// Health check
router.get("/api/health", (req, res) => {
  console.log("✅ /api/health hit");
  res.json({ status: "ok", time: new Date().toISOString() });
});

/* BETA NDA + LOGIN */
const users = new Map();

router.post("/api/beta/agree", (req, res) => {
  console.log("✅ /api/beta/agree hit with body:", req.body);
  const { testerName, testerEmail, password } = req.body || {};
  users.set(testerEmail, { name: testerName, email: testerEmail, agreed: true, password: password || "beta123" });
  res.json({ success: true });
});

router.get("/api/beta/agreement-check", (req, res) => {
  console.log("✅ /api/beta/agreement-check hit with email:", req.query.email);
  const email = req.query.email as string;
  const user = users.get(email);
  res.json({ agreed: !!user, agreement: user || null });
});

router.post("/api/auth/login", (req, res) => {
  console.log("✅ /api/auth/login hit with email:", req.body.email);
  const { email, password } = req.body || {};
  const user = users.get(email);
  if (user) {
    res.json({ success: true, email, name: user.name });
  } else {
    res.status(401).json({ error: "Invalid email or password" });
  }
});

/* UPLOAD + PROJECTS */
const projects = new Map();
const projectData = new Map();

router.post("/api/projects/:projectId/upload-script", (req, res) => {
  console.log("✅ /api/projects/:projectId/upload-script hit");
  res.json({ success: true, parsed: { scenesCount: 28, charactersCount: 9, locationsCount: 6, title: "Imported Screenplay", characters: ["JOHN", "MARY"], locations: ["INT. HOUSE - DAY"] } });
});

export default router;
