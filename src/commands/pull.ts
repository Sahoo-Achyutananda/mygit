import { Repository } from "../repo.js";
import { httpRequest } from "../http.js";
import { readGlobalConfig } from "../config.js";
import type { GitObject } from "../objects.js";
import type { PullRequest, PullResponse } from "../types.js";

export async function cmdPull(args : string[]) : Promise<void>{
    const repo = Repository.open();
    const cfg  = readGlobalConfig();

    const remote = args[0]
        ?? repo.refs.readRemote("origin")
        ?? (cfg.server && cfg.username
            ? `${cfg.server}/git/${cfg.username}/${repo.refs.readRemote("repo")}`
            : null);

    if(!remote) throw new Error("no remote — run: mygit config server <url> && mygit config username <name>");

    const token  = cfg.token;
    const branch = args[1] ?? repo.refs.headBranch() ?? "main";

    const localTip = repo.refs.headCommit();
    const have = localTip ? [localTip] : [];

    const payload : PullRequest = { ref: branch, have };

    const result = JSON.parse(
        await httpRequest(`${remote}/pull`, "POST", payload, token)
    ) as PullResponse;

    for(const raw of result.objects){
        const obj : GitObject = {
            type: raw.type,
            data: Buffer.from(raw.data, "base64"),
        };
        repo.store.write(obj);
    }

    const remoteTip = await httpRequest(`${remote}/refs?name=${branch}`, "GET", undefined, token);
    if(remoteTip){
        repo.refs.writeBranch(branch, remoteTip);
        repo.refs.writeRemote("origin", remote);
        console.log(`pulled ${branch} ← ${remote} (${remoteTip.slice(0, 7)})`);
    }else{
        console.log("nothing to pull");
    }
}
