import * as http from "http";
import * as fs from "fs";
import * as path from "path";
import { Repository } from "./repo.js";
import type { GitObject } from "./objects.js";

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

    if (req.method === "POST" && url.pathname == "/push") {
        const body = JSON.parse(await readBody(req)) as {
            ref: string;
            old: string;
            new: string;
            objects: { type: string; data: string }[];
        }

        const current = repo.refs.readBranch(body.ref) ?? "";
        if (current !== body.old) {
            json(res, { ok: false, error: "non-fast-forward : fetch first" }, 409);
            return;
        }

        // writing all incoming objects to the store
        for (const raw of body.objects) {
            const obj: GitObject = {
                type: raw.type as "blob" | "tree" | "commit",
                data: Buffer.from(raw.data, "base64"),
            };
            repo.store.write(obj);
        }

        //advance the branch ref
        repo.refs.writeBranch(body.ref, body.new);
        json(res, { ok: true });
        return;
    }

});

server.listen(PORT, () => {
    console.log(`mygit server running on http://localhost:${PORT}`);
});




