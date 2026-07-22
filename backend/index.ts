import dotenv from "dotenv";
import { fileURLToPath } from "url";
import path from "path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, ".env") });

import express from "express";
import type { Request, Response, NextFunction } from "express";
import authRoutes from "./routes/auth.js";
import repoRoutes from "./routes/repos.js";
import gitRoutes  from "./routes/git.js";

const app = express();
const PORT = 4000;

app.use(express.json());

app.use("/api/auth",  authRoutes);
app.use("/api/repos", repoRoutes);
app.use("/git",       gitRoutes);

// global error handler — must have 4 params so Express identifies it as error middleware
app.use((err : Error, _req : Request, res : Response, _next : NextFunction) => {
    console.error(err);
    res.status(500).json({ error: err.message ?? "internal server error" });
});

app.listen(PORT, () => {
    console.log(`backend running on http://localhost:${PORT}`);
});