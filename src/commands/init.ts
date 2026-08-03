import * as path from "path";
import { Repository } from "../repo.js";

export function cmdInit(args : string[]){
    const where = args[0] ?? ".";
    const repo  = Repository.init(where);

    // save repo name so push/pull can infer the remote URL without args
    const repoName = path.resolve(where).split(path.sep).pop()!;
    repo.refs.writeRemote("repo", repoName);

    console.log(`Initialized empty mygit repository in ${where}/.mygit`);
}
