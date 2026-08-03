import { Router } from "express";
import * as path from "path";
import * as fs from "fs";
import { prisma } from "../db.js";
import { authMiddleware } from "../middleware/auth.js";
import type { AuthRequest } from "../middleware/auth.js";
import { Repository } from "../../src/repo.js";
import { parseTree, parseCommit } from "../../src/objects.js";

// for all users, the files are stored directly under their names

const router = Router();
const REPOS_ROOT = path.join(process.cwd(), "repos");

// POST /api/repos - create repo in DB + init on disk
// the authMiddleware gets invoked - to verify the tokena nd stuff
// it means - run authMiddleware first, and only if it calls next(), run the actual route handler after it.

router.post("/", authMiddleware, async (req : AuthRequest, res) => {
    const { name } = req.body;
    if(!name){ res.status(400).json({ error: "name required" }); return; }

    const owner = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if(!owner){ res.status(404).json({ error: "user not found" }); return; }

    const repoPath = path.join(REPOS_ROOT, owner.username, name);

    const repo = await prisma.repository.create({
        data: { name, ownerId: req.user!.id },
    });

    fs.mkdirSync(repoPath, { recursive: true });
    Repository.init(repoPath);

    res.status(201).json(repo);
});

// GET /api/repos — list current user's repos
router.get("/", authMiddleware, async (req : AuthRequest, res) => {
    const repos = await prisma.repository.findMany({
        where: { ownerId: req.user!.id },
    });
    res.json(repos);
});

// GET /api/repos/:owner/:name/root — return HEAD's root tree hash
router.get("/:owner/:name/root", async (req, res) => {
    const { owner, name } = req.params;
    const repoPath = path.join(REPOS_ROOT, owner, name);

    if(!fs.existsSync(repoPath)){ res.status(404).json({ error: "repo not found" }); return; }

    const repo = new Repository(repoPath);
    const tip = repo.refs.headCommit();
    if(!tip){ res.status(404).json({ error: "no commits yet" }); return; }

    const commit = parseCommit(repo.store.read(tip));
    res.json({ commitHash: tip, tree: commit.tree });
});

// GET /api/repos/:owner/:name/tree/:hash — parse tree, return entries
router.get("/:owner/:name/tree/:hash", async (req, res) => {
    const { owner, name, hash } = req.params;
    const repoPath = path.join(REPOS_ROOT, owner, name);

    if(!fs.existsSync(repoPath)){ res.status(404).json({ error: "repo not found" }); return; }

    const repo = new Repository(repoPath);
    const entries = parseTree(repo.store.read(hash));
    res.json(entries);
});

// GET /api/repos/:owner/:name/blob/:hash — return raw blob content
router.get("/:owner/:name/blob/:hash", async (req, res) => {
    const { owner, name, hash } = req.params;
    const repoPath = path.join(REPOS_ROOT, owner, name);

    if(!fs.existsSync(repoPath)){ res.status(404).json({ error: "repo not found" }); return; }

    const repo = new Repository(repoPath);
    const blob = repo.store.read(hash);
    res.setHeader("Content-Type", "text/plain");
    res.send(blob.data);
});

// GET /api/repos/:owner/:name/commits — full commit log
router.get("/:owner/:name/commits", async (req, res) => {
    const { owner, name } = req.params;
    const repoPath = path.join(REPOS_ROOT, owner, name);

    if(!fs.existsSync(repoPath)){ res.status(404).json({ error: "repo not found" }); return; }

    const repo = new Repository(repoPath);
    const log = repo.getLog();
    res.json(log);
});

// GET /api/repos/:owner/:name/commits/:hash — single commit detail
router.get("/:owner/:name/commits/:hash", async (req, res) => {
    const { owner, name, hash } = req.params;
    const repoPath = path.join(REPOS_ROOT, owner, name);

    if(!fs.existsSync(repoPath)){ res.status(404).json({ error: "repo not found" }); return; }

    const repo = new Repository(repoPath);
    const commit = parseCommit(repo.store.read(hash));
    res.json({ hash, ...commit });
});

export default router;