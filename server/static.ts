import express from "express";
import path from "path";

export const serveStatic = (app: express.Express) => {
  const distPath = path.resolve(process.cwd(), "dist");
  app.use(express.static(distPath));

  // SPA fallback for React Router (Express 5 compatible)
  app.use((req, res) => {
    res.sendFile(path.resolve(distPath, "index.html"));
  });
};
