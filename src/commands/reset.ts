import * as fs   from "fs";
import * as path from "path";
import { Repository } from "../repo.js";
import { parseCommit } from "../objects.js";

// walk back N commits from startHash
// e.g. HEAD~2 walks back 2 times
function walkBack(startHash : string, steps : number, repo : Repository) : string {
    let hash = startHash;
    for(let i = 0; i < steps; i++){
        const commit = parseCommit(repo.store.read(hash)); // just to revise - uss commit ke path ke andar jo file hai - udhar se woh commit details aata hai (read is implemented like that !)
        // the commit is then parsed for reading the parent - and to recursively go back step no of times
        if(!commit.parent) throw new Error(`not enough history — only ${i} commit(s) before HEAD`);
        hash = commit.parent;
    }
    return hash;
}

// parse the target argument into a commit hash
// supports: HEAD~1, HEAD~2, HEAD, or a raw hash
function resolveTarget(target : string, repo : Repository) : string {
    const headHash = repo.refs.headCommit();
    if(!headHash) throw new Error("no commits yet");

    const tildeMatch = target.match(/^HEAD~(\d+)$/i);
    if(tildeMatch) return walkBack(headHash, parseInt(tildeMatch[1]!), repo);

    if(target.toUpperCase() === "HEAD") return headHash;

    // assume it's a raw commit hash
    if(!repo.store.has(target)) throw new Error(`commit ${target} not found`);
    return target;
}

export function cmdReset(args : string[]) {
    // parse flags and target
    let mode : "soft" | "mixed" | "hard" = "mixed"; // default is --mixed
    let targetArg = "HEAD~1"; // default: go back one commit

    for(const arg of args){
        if(arg === "--soft")  { mode = "soft";  continue; }
        if(arg === "--mixed") { mode = "mixed"; continue; }
        if(arg === "--hard")  { mode = "hard";  continue; }
        targetArg = arg; // anything else is the target
    }

    const repo = Repository.open();

    const targetHash = resolveTarget(targetArg, repo);
    const targetCommit = parseCommit(repo.store.read(targetHash));

    // move the branch pointer to the target commit
    const branch = repo.refs.headBranch();
    if(branch) 
        repo.refs.writeBranch(branch, targetHash);
    else
        repo.refs.setHeadDetached(targetHash);

    if(mode === "soft"){
        // soft: only move the pointer - index and disk stay as they were
        console.log(`HEAD is now at ${targetHash.slice(0, 7)} (soft)`);
        return;
    }

    // mixed + hard: reset index to match the target commit's tree
    const targetFiles = repo.treeToEntries(targetCommit.tree, "");
    repo.index.load();

    // clear the index and repopulate from the target tree
    for(const p of [...repo.index.all().keys()]) repo.index.remove(p);
    for(const [p, h] of targetFiles) repo.index.stage(p, h);
    repo.index.save();

    if(mode === "mixed"){
        console.log(`HEAD is now at ${targetHash.slice(0, 7)} (mixed — index reset, working tree untouched)`);
        return;
    }

    // hard: also restore files on disk to match the target commit
    repo.restoreTree(targetCommit.tree, repo.root);

    // remove files that exist on disk but are not in the target tree
    // (files that were added after the target commit)
    function cleanDir(dir : string, prefix : string) {
        for(const entry of fs.readdirSync(dir, { withFileTypes: true })){
            if(entry.name === ".mygit") continue;
            const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
            const full = path.join(dir, entry.name);
            if(entry.isDirectory()){
                cleanDir(full, rel);
                // remove empty directories
                if(fs.readdirSync(full).length === 0) fs.rmdirSync(full);
            }else{
                if(!targetFiles.has(rel)) fs.unlinkSync(full);
            }
        }
    }
    
    cleanDir(repo.root, "");

    console.log(`HEAD is now at ${targetHash.slice(0, 7)} (hard — index and working tree reset)`);
}
