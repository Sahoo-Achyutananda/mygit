import { Repository } from "../repo.js";
import { httpRequest } from "../http.js";
import { readGlobalConfig } from "../config.js";
import type { PushRequest, PushResponse } from "../types.js";

export async function cmdPush(args : string[]) : Promise<void>{
    const repo = Repository.open();
    const cfg  = readGlobalConfig();

    // URL priority: CLI arg → saved origin → construct from global config
    const remote = args[0]
        ?? repo.refs.readRemote("origin")
        ?? (cfg.server && cfg.username
            ? `${cfg.server}/git/${cfg.username}/${repo.refs.readRemote("repo")}`
            : null);

    if(!remote) throw new Error("no remote — run: mygit config server <url> && mygit config username <name>");

    const token  = cfg.token;
    const branch = args[1] ?? repo.refs.headBranch() ?? "main";

    const localTip = repo.refs.headCommit();
    if(!localTip) throw new Error("nothing to push - no commits");

    const remoteHash = await httpRequest(`${remote}/refs?name=${branch}`, "GET");
    const stop = remoteHash ? new Set([remoteHash]) : new Set<string>();

    const toSend = repo.reachable(localTip, stop);

    const payload : PushRequest = {
        ref: branch,
        old: remoteHash,
        new: localTip,
        objects: [...toSend].map(hash => {
            const obj = repo.store.read(hash);
            return { hash, type: obj.type, data: obj.data.toString("base64") };
        }),
    };

    const result = JSON.parse(
        await httpRequest(`${remote}/push`, "POST", payload, token)
    ) as PushResponse;

    if(!result.ok) throw new Error(`push rejected: ${result.error}`);

    repo.refs.writeRemote("origin", remote);
    console.log(`pushed ${branch} → ${remote}`);
}
