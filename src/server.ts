import * as http from "http";
import * as fs from "fs";
import * as path from "path";
import { Repository } from "./repo.js";
import type { GitObject } from "./objects.js";
import type { PushRequest, PushResponse, PullRequest, PullResponse } from "./types.js";

const PORT = 3000;

// this is how the server is going to read the request
function readBody(req: http.IncomingMessage): Promise<string> {
    return new Promise((resolve, reject) => {
        const chunks: Buffer[] = [];
        req.on("data", chunk => chunks.push(chunk));
        req.on("end", () => resolve(Buffer.concat(chunks).toString()));
        req.on("error", reject);
    });
}

// we send back a json response
// data is of unknown datatype
function json(res: http.ServerResponse, data: unknown, status = 200) {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
}

const REPO_PATH = "C:/Users/SAHOO/Desktop/PROJECTS/mygit/server-repo";

const repo = fs.existsSync(path.join(REPO_PATH, ".mygit"))
    ? new Repository(REPO_PATH)
    : Repository.init(REPO_PATH);



// this is how we create a server in node
const server = http.createServer(async (req, res) => {
    const url = new URL(req.url!, `http://localhost:${PORT}`);
    if (req.method === "GET" && url.pathname === "/refs") {
        const branch = url.searchParams.get("name") ?? "main"; // taking it from the query param
        const hash = repo.refs.readBranch(branch) ?? "";

        res.writeHead(200, { "Content-Type": "text/plain" }); // writing into the head of the HTTP response, we can add custom fields too
        res.end(hash); // writing into the body of the HTTP response

        return;
    }

    if(req.method === "POST" && url.pathname === "/pull"){
        const body = JSON.parse(await readBody(req)) as PullRequest;

        const tip = repo.refs.readBranch(body.ref);
        if(!tip){
            json(res, { objects: [] } satisfies PullResponse);
            return;
        }

        const stop = new Set(body.have);
        const hashes = repo.reachable(tip, stop);

        const response: PullResponse = {
            objects: [...hashes].map(hash => {
                const obj = repo.store.read(hash);
                return { hash, type: obj.type, data: obj.data.toString("base64") };
            }),
        };

        json(res, response);
        return;
    }

    if (req.method === "POST" && url.pathname === "/push") {
        const body = JSON.parse(await readBody(req)) as PushRequest;

        const current = repo.refs.readBranch(body.ref) ?? "";
        if (current !== body.old) {
            json(res, { ok: false, error: "non-fast-forward : fetch first" } satisfies PushResponse, 409);
            return;
        }

        for (const raw of body.objects) {
            const obj: GitObject = {
                type: raw.type as "blob" | "tree" | "commit",
                data: Buffer.from(raw.data, "base64"),
            };
            repo.store.write(obj);
        }

        repo.refs.writeBranch(body.ref, body.new);
        json(res, { ok: true } satisfies PushResponse);
        return;
    }

    json(res, { error: "not found" }, 404);

});

server.listen(PORT, () => {
    console.log(`mygit server running on http://localhost:${PORT}`);
});




