import { Repository } from "../repo.js";
import { httpRequest } from "../http.js";
import type { GitObject } from "../objects.js";
import type { PullRequest, PullResponse } from "../types.js";

export async function cmdPull(args : string[]) : Promise<void>{
    const remote = args[0] ?? "http://localhost:3000";
    const branch = args[1] ?? "main";

    const repo = Repository.open();

    // 1. tell server what we already have so it skips those objects
    const localTip = repo.refs.headCommit();
    const have = localTip ? [localTip] : [];

    const payload : PullRequest = { ref: branch, have };

    // 2. fetch missing objects from server
    const result = JSON.parse(
        await httpRequest(`${remote}/pull`, "POST", payload)
    ) as PullResponse;

    // 3. write each received object into our local store
    for(const raw of result.objects){
        const obj : GitObject = {
            type: raw.type,
            data: Buffer.from(raw.data, "base64"),
        };
        repo.store.write(obj);
    }

    // 4. update local branch ref to point at remote tip
    const remoteTip = await httpRequest(`${remote}/refs?name=${branch}`, "GET");
    if(remoteTip){
        repo.refs.writeBranch(branch, remoteTip);
        console.log(`pulled ${branch} ← ${remote} (${remoteTip.slice(0, 7)})`);
    }else{
        console.log("nothing to pull");
    }
}
