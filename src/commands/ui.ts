import * as path from "path";
import * as fs from "fs";
import * as net from "net";
import { fileURLToPath } from "url";
import express from "express";
import type { Request, Response } from "express";
import open from "open";
import { Repository } from "../repo.js";
import { makeBlob, hashObject, makeCommit, parseCommit } from "../objects.js";
import { unifiedDiff } from "../diff.js";
import { readGlobalConfig } from "../config.js";
import { cmdPull } from "./pull.js";
import { cmdPush } from "./push.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// tsx:      __dirname = .../mygit/src/commands     → up 2 = project root
// compiled: __dirname = .../mygit/dist/src/commands → up 3 = project root
function findUiDist() : string {
    const up2 = path.resolve(__dirname, "..", "..", "ui", "dist");
    const up3 = path.resolve(__dirname, "..", "..", "..", "ui", "dist");
    if(fs.existsSync(up2)) return up2;
    if(fs.existsSync(up3)) return up3;
    return up2;
}
const UI_DIST = findUiDist();

type ChangeType = "added" | "modified" | "deleted";
interface FileEntry { path : string; change : ChangeType }

// walk all files under root, returning posix-style relative paths
function walkDir(root : string, rel = "") : string[] {
    const results : string[] = [];
    const dir = rel ? path.join(root, rel) : root;
    for(const entry of fs.readdirSync(dir, { withFileTypes: true })){
        if(entry.name === ".mygit") continue;
        const relPath = rel ? `${rel}/${entry.name}` : entry.name;
        if(entry.isDirectory()){
            if(fs.existsSync(path.join(root, relPath, ".mygit"))) continue; // skip nested repos
            results.push(...walkDir(root, relPath));
        }else{
            results.push(relPath);
        }
    }
    return results;
}

function findPort(start : number) : Promise<number> {
    return new Promise(resolve => {
        const s = net.createServer();
        s.listen(start, () => { s.close(() => resolve(start)); });
        s.on("error", () => findPort(start + 1).then(resolve));
    });
}

export async function cmdUi() : Promise<void> {
    if(!fs.existsSync(UI_DIST)){
        console.error("ui/dist not found — run: npm run build:ui");
        process.exit(1);
    }

    const repo = Repository.open();
    const app  = express();
    app.use(express.json());

    // ── status ────────────────────────────────────────────────────────────────
    app.get("/api/status", (_req : Request, res : Response) => {
        try{
            repo.index.load();
            const indexMap  = repo.index.all();
            const headHash  = repo.refs.headCommit();
            const headFiles = headHash
                ? repo.treeToEntries(parseCommit(repo.store.read(headHash)).tree, "")
                : new Map<string, string>();

            const diskFiles = new Set(walkDir(repo.root));

            // unstaged: diff between disk and index
            const unstaged : FileEntry[] = [];
            for(const filePath of diskFiles){
                const indexHash = indexMap.get(filePath);
                if(!indexHash){
                    unstaged.push({ path: filePath, change: "added" });
                }else{
                    const diskHash = hashObject(makeBlob(fs.readFileSync(path.join(repo.root, filePath))));
                    if(diskHash !== indexHash) unstaged.push({ path: filePath, change: "modified" });
                }
            }
            for(const [filePath] of indexMap){
                if(!diskFiles.has(filePath)) unstaged.push({ path: filePath, change: "deleted" });
            }

            // staged: diff between index and HEAD
            const staged : FileEntry[] = [];
            for(const [filePath, hash] of indexMap){
                const hh = headFiles.get(filePath);
                if(!hh)           staged.push({ path: filePath, change: "added" });
                else if(hash !== hh) staged.push({ path: filePath, change: "modified" });
            }
            for(const [filePath] of headFiles){
                if(!indexMap.has(filePath)) staged.push({ path: filePath, change: "deleted" });
            }

            res.json({ branch: repo.refs.headBranch(), unstaged, staged });
        }catch(e){ res.status(500).json({ error: (e as Error).message }); }
    });

    // ── log ───────────────────────────────────────────────────────────────────
    app.get("/api/log", (_req : Request, res : Response) => {
        try{
            const raw = repo.getLog();
            const commits = raw.map(entry => {
                const match = entry.author.match(/^(.+?) <.+?> (\d+)/);
                return {
                    hash      : entry.hash,
                    shortHash : entry.hash.slice(0, 7),
                    author    : match?.[1] ?? entry.author,
                    message   : entry.message,
                    timestamp : match ? parseInt(match[2]!) : 0,
                };
            });
            res.json({ commits });
        }catch(e){ res.status(500).json({ error: (e as Error).message }); }
    });

    // ── branches ──────────────────────────────────────────────────────────────
    app.get("/api/branches", (_req : Request, res : Response) => {
        try{
            res.json({ current: repo.refs.headBranch(), branches: repo.refs.listBranches() });
        }catch(e){ res.status(500).json({ error: (e as Error).message }); }
    });

    // ── graph ─────────────────────────────────────────────────────────────────
    // returns all commits reachable from any branch, with parent hashes for graph drawing
    app.get("/api/graph", (_req : Request, res : Response) => {
        try{
            const branchNames = repo.refs.listBranches();
            const currentBranch = repo.refs.headBranch();

            // collect all commits reachable from all branch tips
            const visited = new Map<string, object>();

            for(const branch of branchNames){
                const tip = repo.refs.readBranch(branch);
                if(!tip) continue;

                let hash : string | null = tip;
                while(hash && !visited.has(hash)){
                    const obj    = repo.store.read(hash);
                    const commit = parseCommit(obj);

                    // parse ALL parent lines (merge commits have two parents)
                    const parents : string[] = [];
                    for(const line of obj.data.toString().split("\n")){
                        if(line.startsWith("parent ")) parents.push(line.slice(7));
                        if(line === "") break; // headers end at blank line
                    }

                    const match = commit.author.match(/^(.+?) <.+?> (\d+)/);
                    visited.set(hash, {
                        hash,
                        shortHash : hash.slice(0, 7),
                        message   : commit.message,
                        author    : match?.[1] ?? commit.author,
                        timestamp : match ? parseInt(match[2]!) : 0,
                        parents,
                    });

                    hash = commit.parent; // follow first parent to continue the chain
                }
            }

            // branch refs: which commit each branch points to
            const refs = branchNames.map(name => ({
                name,
                hash      : repo.refs.readBranch(name)!,
                isCurrent : name === currentBranch,
            }));

            res.json({ commits: [...visited.values()], refs });
        }catch(e){ res.status(500).json({ error: (e as Error).message }); }
    });

    // ── diff ──────────────────────────────────────────────────────────────────
    app.get("/api/diff", (req : Request, res : Response) => {
        try{
            const filePath = req.query["file"] as string;
            const mode     = (req.query["mode"] as string) ?? "unstaged";
            repo.index.load();
            const indexHash = repo.index.getHash(filePath);

            if(mode === "staged"){
                const headHash  = repo.refs.headCommit();
                const headFiles = headHash
                    ? repo.treeToEntries(parseCommit(repo.store.read(headHash)).tree, "")
                    : new Map<string, string>();
                const hh = headFiles.get(filePath);
                const oldText = hh ? repo.store.read(hh).data.toString("utf8") : "";
                const newText = indexHash ? repo.store.read(indexHash).data.toString("utf8") : "";
                res.json({ diff: unifiedDiff(oldText, newText, filePath, filePath) });
            }else{
                const indexText = indexHash ? repo.store.read(indexHash).data.toString("utf8") : "";
                const diskPath  = path.join(repo.root, filePath);
                const diskText  = fs.existsSync(diskPath) ? fs.readFileSync(diskPath, "utf8") : "";
                res.json({ diff: unifiedDiff(indexText, diskText, filePath, filePath) });
            }
        }catch(e){ res.status(500).json({ error: (e as Error).message }); }
    });

    // ── stage ─────────────────────────────────────────────────────────────────
    app.post("/api/stage", (req : Request, res : Response) => {
        try{
            const { filePath } = req.body as { filePath : string };
            repo.index.load();
            const fullPath = path.join(repo.root, filePath);
            if(fs.existsSync(fullPath)){
                const hash = repo.store.write(makeBlob(fs.readFileSync(fullPath)));
                repo.index.stage(filePath, hash);
            }else{
                repo.index.remove(filePath);
            }
            repo.index.save();
            res.json({ ok: true });
        }catch(e){ res.status(500).json({ error: (e as Error).message }); }
    });

    // ── unstage ───────────────────────────────────────────────────────────────
    app.post("/api/unstage", (req : Request, res : Response) => {
        try{
            const { filePath } = req.body as { filePath : string };
            repo.index.load();
            const headHash  = repo.refs.headCommit();
            const headFiles = headHash
                ? repo.treeToEntries(parseCommit(repo.store.read(headHash)).tree, "")
                : new Map<string, string>();
            if(headFiles.has(filePath)){
                repo.index.stage(filePath, headFiles.get(filePath)!);
            }else{
                repo.index.remove(filePath);
            }
            repo.index.save();
            res.json({ ok: true });
        }catch(e){ res.status(500).json({ error: (e as Error).message }); }
    });

    // ── commit ────────────────────────────────────────────────────────────────
    app.post("/api/commit", (req : Request, res : Response) => {
        try{
            const { message } = req.body as { message : string };
            const cfg    = readGlobalConfig();
            const author = cfg.username ?? "unknown";
            const email  = cfg.username ? `${cfg.username}@mygit` : "unknown@mygit";
            repo.index.load();
            const treeHash   = repo.writeTree();
            const parentHash = repo.refs.headCommit();
            const commit     = makeCommit(treeHash, parentHash, author, email, message);
            const commitHash = repo.store.write(commit);
            const branch     = repo.refs.headBranch();
            if(branch) repo.refs.writeBranch(branch, commitHash);
            else repo.refs.setHeadDetached(commitHash);
            res.json({ hash: commitHash });
        }catch(e){ res.status(500).json({ error: (e as Error).message }); }
    });

    // ── pull ──────────────────────────────────────────────────────────────────
    app.post("/api/pull", async (_req : Request, res : Response) => {
        try{
            await cmdPull([]);
            res.json({ ok: true });
        }catch(e){ res.status(500).json({ error: (e as Error).message }); }
    });

    // ── push ──────────────────────────────────────────────────────────────────
    app.post("/api/push", async (_req : Request, res : Response) => {
        try{
            await cmdPush([]);
            res.json({ ok: true });
        }catch(e){ res.status(500).json({ error: (e as Error).message }); }
    });

    // ── checkout ──────────────────────────────────────────────────────────────
    app.post("/api/checkout", (req : Request, res : Response) => {
        try{
            const { branch } = req.body as { branch : string };
            const hash = repo.refs.readBranch(branch);
            if(!hash){ res.status(404).json({ error: `branch ${branch} not found` }); return; }
            repo.refs.setHeadBranch(branch);
            const commit = parseCommit(repo.store.read(hash));
            repo.restoreTree(commit.tree, repo.root);
            const files = repo.treeToEntries(commit.tree, "");
            repo.index.load();
            for(const p of [...repo.index.all().keys()]) repo.index.remove(p);
            for(const [p, h] of files) repo.index.stage(p, h);
            repo.index.save();
            res.json({ ok: true });
        }catch(e){ res.status(500).json({ error: (e as Error).message }); }
    });

    // ── create branch ─────────────────────────────────────────────────────────
    app.post("/api/branch", (req : Request, res : Response) => {
        try{
            const { name } = req.body as { name : string };
            const current = repo.refs.headCommit();
            if(current) repo.refs.writeBranch(name, current);
            res.json({ ok: true });
        }catch(e){ res.status(500).json({ error: (e as Error).message }); }
    });

    // serve the built React app
    app.use(express.static(UI_DIST));
    app.get("/{*splat}", (_req, res) => res.sendFile(path.join(UI_DIST, "index.html")));

    const port = await findPort(4000);
    app.listen(port, async () => {
        const url = `http://localhost:${port}`;
        console.log(`mygit ui → ${url}  (ctrl+c to stop)`);
        await open(url);
    });

    // keep alive
    await new Promise(() => {});
}
