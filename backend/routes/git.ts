import { Router } from "express";
import * as path from "path";
import * as fs from "fs";
import { Repository } from "../../src/repo.js";
import type { GitObject } from "../../src/objects.js";
import type { PushRequest, PushResponse, PullRequest, PullResponse } from "../../src/types.js";

const router = Router();
const REPOS_ROOT = path.join(process.cwd(), "repos");

function getRepo(owner : string, name : string) : Repository | null{
    const repoPath = path.join(REPOS_ROOT, owner, name);
    if(!fs.existsSync(repoPath)) return null;
    return new Repository(repoPath);
}

// GET /git/:owner/:name/refs?name=main
router.get("/:owner/:name/refs", (req, res) => {
    const { owner, name } = req.params;
    const branch = (req.query.name as string) ?? "main";

    const repo = getRepo(owner, name);
    if(!repo){ res.status(404).send(""); return; }

    const hash = repo.refs.readBranch(branch) ?? "";
    res.setHeader("Content-Type", "text/plain");
    res.send(hash);
});

// POST /git/:owner/:name/pull
router.post("/:owner/:name/pull", async (req, res) => {
    const { owner, name } = req.params;
    const body = req.body as PullRequest;

    const repo = getRepo(owner, name);
    if(!repo){ res.json({ objects: [] } satisfies PullResponse); return; }

    const tip = repo.refs.readBranch(body.ref);
    if(!tip){ res.json({ objects: [] } satisfies PullResponse); return; }

    const stop = new Set(body.have);
    const hashes = repo.reachable(tip, stop);

    const response : PullResponse = {
        objects: [...hashes].map(hash => {
            const obj = repo.store.read(hash);
            return { hash, type: obj.type, data: obj.data.toString("base64") };
        }),
    };

    res.json(response);
});

// POST /git/:owner/:name/push
router.post("/:owner/:name/push", async (req, res) => {
    const { owner, name } = req.params;
    const body = req.body as PushRequest;

    // auto-create repo on first push if it doesn't exist yet
    let repo = getRepo(owner, name);
    if(!repo){
        const repoPath = path.join(REPOS_ROOT, owner, name);
        fs.mkdirSync(repoPath, { recursive: true });
        repo = Repository.init(repoPath);
    }

    const current = repo.refs.readBranch(body.ref) ?? "";
    if(current !== body.old){
        res.status(409).json({ ok: false, error: "non-fast-forward: fetch first" } satisfies PushResponse);
        return;
    }

    for(const raw of body.objects){
        const obj : GitObject = {
            type: raw.type,
            data: Buffer.from(raw.data, "base64"),
        };
        repo.store.write(obj);
    }

    repo.refs.writeBranch(body.ref, body.new);
    res.json({ ok: true } satisfies PushResponse);
});

export default router;
