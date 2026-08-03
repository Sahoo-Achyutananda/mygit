import * as fs   from "fs";
import * as path from "path";
import { Repository }        from "../repo.js";
import { parseCommit, makeBlob, makeCommit } from "../objects.js";
import { mergeText }         from "../merge.js";
import { readGlobalConfig }  from "../config.js";

// this thing is very similar to merge 

export function cmdCherryPick(args : string[]) {
    const targetHash = args[0];
    if(!targetHash){ console.error("usage: mygit cherry-pick <commit-hash>"); return; }

    const repo = Repository.open();

    // make sure the hash exists
    if(!repo.store.has(targetHash)){ 
        console.error(`commit ${targetHash} not found`); 
        return; 
    }

    const ourHash = repo.refs.headCommit();
    if(!ourHash){ 
        console.error("no commits on current branch"); 
        return; 
    }

    const targetCommit = parseCommit(repo.store.read(targetHash));

    // base = parent of the cherry-picked commit (what it changed FROM)
    // if it's the initial commit, base is empty
    const baseFiles = targetCommit.parent
        ? repo.treeToEntries(parseCommit(repo.store.read(targetCommit.parent)).tree, "")
        : new Map<string, string>();

    const theirFiles = repo.treeToEntries(targetCommit.tree, "");   // cherry-picked commit
    const ourFiles = repo.treeToEntries(parseCommit(repo.store.read(ourHash)).tree, ""); // current HEAD

    const readBlob = (hash : string | null) =>
        hash ? repo.store.read(hash).data.toString("utf8") : "";

    repo.index.load();
    let hasConflict = false;

    // all paths touched by the cherry-pick or present in ours
    const allPaths = new Set([...baseFiles.keys(), ...theirFiles.keys(), ...ourFiles.keys()]);

    for(const filePath of allPaths){
        const baseH = baseFiles.get(filePath)  ?? null;
        const ourH = ourFiles.get(filePath)   ?? null;
        const theirH = theirFiles.get(filePath) ?? null;

        const fullPath = path.join(repo.root, filePath);

        // cherry-picked commit didn't touch this file at all — skip
        if(baseH === theirH) continue;

        // cherry-picked commit deleted this file
        if(!theirH){
            repo.index.remove(filePath);
            if(fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
            continue;
        }

        // cherry-picked commit added or modified this file — 3-way merge
        const { text, hasConflict: conflict } = mergeText(
            readBlob(baseH), readBlob(ourH), readBlob(theirH)
        );
        fs.mkdirSync(path.dirname(fullPath), { recursive: true });
        fs.writeFileSync(fullPath, text);

        if(conflict){
            console.log(`CONFLICT: ${filePath}`);
            hasConflict = true;
        }else{
            const hash = repo.store.write(makeBlob(text));
            repo.index.stage(filePath, hash);
        }
    }

    repo.index.save();

    if(hasConflict){
        console.log("\nCherry-pick stopped due to conflicts — fix them then commit.");
        return;
    }

    // create a new commit with the same message
    const cfg = readGlobalConfig();
    const author = cfg.username ?? "unknown";
    const email = cfg.username ? `${cfg.username}@mygit` : "unknown@mygit";

    const treeHash = repo.writeTree();
    const commit = makeCommit(treeHash, ourHash, author, email, targetCommit.message);
    const commitHash = repo.store.write(commit);

    const branch = repo.refs.headBranch();
    if(branch) 
        repo.refs.writeBranch(branch, commitHash);
    else       
        repo.refs.setHeadDetached(commitHash);

    console.log(`cherry-picked ${targetHash.slice(0, 7)} → ${commitHash.slice(0, 7)}  "${targetCommit.message}"`);
}
