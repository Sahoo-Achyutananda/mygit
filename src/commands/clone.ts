import * as path from "path";
import { Repository } from "../repo.js";
import { parseCommit } from "../objects.js";
import { cmdPull } from "./pull.js";

export async function cmdClone(args : string[]) : Promise<void>{
    const remote = args[0];
    const target = args[1] ?? remote!.split("/").pop()!;

    if(!remote) throw new Error("usage: mygit clone <http://host/git/owner/repo> <dir>");

    // 1. init a fresh empty repo at the target directory
    Repository.init(target);
    process.chdir(target);

    // 2. pull everything (have=[] since we have nothing locally)
    await cmdPull([remote, "main"]);

    // 3. restore files from the pulled commit tree onto disk
    const repo = Repository.open();
    const tip = repo.refs.readBranch("main");
    if(!tip){ console.log("cloned empty repo"); return; }

    const commit = parseCommit(repo.store.read(tip));
    repo.restoreTree(commit.tree, repo.root);

    // 4. rebuild index so status/add work correctly after clone
    const files = repo.treeToEntries(commit.tree, "");
    for(const [filePath, hash] of files){
        repo.index.stage(filePath, hash);
    }
    repo.index.save();

    repo.refs.setHeadBranch("main");

    // 5. save origin so push/pull work with no args after clone
    repo.refs.writeRemote("origin", remote);
    console.log(`cloned into ${path.resolve(target)}`);
}
