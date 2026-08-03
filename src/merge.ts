import * as fs from "fs"
import * as path from "path"
import { Repository } from "./repo.js"
import { parseCommit, makeBlob } from "./objects.js"
import { readGlobalConfig } from "./config.js"

export function findLCA(hashA : string, hashB : string, repo : Repository): string | null {
    const getAncestors = (hash : string) : Set<string> =>{
        const ancestors = new Set<string>();
        const commit = parseCommit(repo.store.read(hash));
        ancestors.add(hash);
        if(commit.parent){
            const gen = getAncestors(commit.parent);
            for(const h of gen) ancestors.add(h);
        }
        return ancestors;
    }

    const ancestorsA = getAncestors(hashA);
    let curr : string | null = hashB;
    while(curr){
        if(ancestorsA.has(curr)) return curr;
        const c = parseCommit(repo.store.read(curr));
        curr = c.parent;
    }

    return null;
}


export function mergeText(base : string, ours : string, theirs : string) : {text : string, hasConflict : boolean} {
    const baseLines = base.split("\n");
    const oursLines = ours.split("\n");
    const theirsLines = theirs.split("\n");

    let result = "";
    let hasConflict = false;

    for(let i = 0; i < Math.max(baseLines.length, oursLines.length, theirsLines.length); i++){
        const baseLine = baseLines[i]   ?? "";
        const oursLine = oursLines[i]   ?? "";
        const theirsLine = theirsLines[i] ?? "";

        if(oursLine === theirsLine){
            result += oursLine + "\n";                      // both sides agree
        } else if(baseLine === oursLine){
            result += theirsLine + "\n";                    // only theirs changed → take theirs
        } else if(baseLine === theirsLine){
            result += oursLine + "\n";                      // only ours changed → take ours
        } else {
            result += "<<<<<<< ours\n" + oursLine + "\n=======\n" + theirsLine + "\n>>>>>>> theirs\n";
            hasConflict = true;
        }
    }

    return { text: result, hasConflict };
}

export function makeMergeCommit(treeHash : string, parent1 : string, parent2 : string, author : string, email : string, message : string){
    const ts = `${Math.floor(Date.now()/1000)} +0000`;
    const who = `${author} <${email}> ${ts}`;
    const text = [
        `tree ${treeHash}`,
        `parent ${parent1}`,
        `parent ${parent2}`,
        `author ${who}`,
        `committer ${who}`,
        ``,
        message,
    ].join("\n");

    return { type: "commit" as const, data: Buffer.from(text) }
}
