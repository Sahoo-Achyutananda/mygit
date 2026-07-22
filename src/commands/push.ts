import { Repository } from "../repo.js";
import { httpRequest } from "../http.js";
import type { PushRequest, PushResponse } from "../types.js";

export async function cmdPush(args : string[]) : Promise<void>{
    const repo = Repository.open();

    // use saved origin if no URL passed
    const remote = args[0] ?? repo.refs.readRemote("origin");
    if(!remote) throw new Error("no remote — run: mygit push <url>");

    const branch = args[1] ?? repo.refs.headBranch() ?? "main";

    const localTip = repo.refs.headCommit();
    if(!localTip) throw new Error("nothing to push - no commits");

    // 1. get what the server currently has on this branch
    const remoteHash = await httpRequest(`${remote}/refs?name=${branch}`, "GET");
    const stop = remoteHash ? new Set([remoteHash]) : new Set<string>();

    // 2. compute objects the server doesn't have yet
    const toSend = repo.reachable(localTip, stop);

    // 3. build the request payload
    const payload : PushRequest = {
        ref: branch,
        old: remoteHash,
        new: localTip,
        objects: [...toSend].map(hash => {
            const obj = repo.store.read(hash);
            return { hash, type: obj.type, data: obj.data.toString("base64") };
        }),
    };

    // 4. send to server
    const result = JSON.parse(
        await httpRequest(`${remote}/push`, "POST", payload)
    ) as PushResponse;

    if(!result.ok) throw new Error(`push rejected: ${result.error}`);

    // 5. save remote URL so next push needs no args
    repo.refs.writeRemote("origin", remote);
    console.log(`pushed ${branch} → ${remote}`);
}
