import * as fs from "fs";
import { Repository } from "../repo.js";
import { parseCommit } from "../objects.js";
import { unifiedDiff } from "../diff.js";

function readBlob(repo : Repository, hash : string) : string{
    return repo.store.read(hash).data.toString("utf8");
}

export function cmdDiff(args : string[]) : void{
    const repo = Repository.open();
    repo.index.load();

    const indexMap = repo.index.all();
    const headHash = repo.refs.headCommit();
    const headFiles = headHash
        ? repo.treeToEntries(parseCommit(repo.store.read(headHash)).tree, "")
        : new Map<string, string>();

    // mygit diff --staged  ->  index vs HEAD
    if(args[0] === "--staged"){
        let anyDiff = false;
        for(const [filePath, indexHash] of indexMap){
            const oldText = headFiles.has(filePath) ? readBlob(repo, headFiles.get(filePath)!) : "";
            const out = unifiedDiff(oldText, readBlob(repo, indexHash), filePath, filePath);
            if(out){ console.log(out); anyDiff = true; }
        }
        for(const [filePath, hash] of headFiles){
            if(!indexMap.has(filePath)){
                const out = unifiedDiff(readBlob(repo, hash), "", filePath, filePath);
                if(out){ console.log(out); anyDiff = true; }
            }
        }
        if(!anyDiff) console.log("no staged changes");
        return;
    }

    // mygit diff <hash1> <hash2>  -> two commits
    if(args.length === 2){
        const [hash1, hash2] = args as [string, string];
        const tree1 = repo.treeToEntries(parseCommit(repo.store.read(hash1)).tree, "");
        const tree2 = repo.treeToEntries(parseCommit(repo.store.read(hash2)).tree, "");
        const allFiles = new Set([...tree1.keys(), ...tree2.keys()]);
        let anyDiff = false;
        for(const filePath of allFiles){
            const oldText = tree1.has(filePath) ? readBlob(repo, tree1.get(filePath)!) : "";
            const newText = tree2.has(filePath) ? readBlob(repo, tree2.get(filePath)!) : "";
            const out = unifiedDiff(oldText, newText, filePath, filePath);
            if(out){ console.log(out); anyDiff = true; }
        }
        if(!anyDiff) console.log("no differences");
        return;
    }

    // mygit diff  ->  working tree vs index
    let anyDiff = false;
    for(const [filePath, indexHash] of indexMap){
        if(!fs.existsSync(filePath)){
            const out = unifiedDiff(readBlob(repo, indexHash), "", filePath, filePath);
            if(out){ console.log(out); anyDiff = true; }
            continue;
        }
        const diskText = fs.readFileSync(filePath, "utf8");
        const out = unifiedDiff(readBlob(repo, indexHash), diskText, filePath, filePath);
        if(out){ console.log(out); anyDiff = true; }
    }
    if(!anyDiff) console.log("no unstaged changes");
}
