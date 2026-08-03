import * as fs from "fs";
import * as path from "path";
import { Repository } from "../repo.js";
import { makeBlob } from "../objects.js";

function expandPaths(inputPath : string) : string[] {
    const stat = fs.statSync(inputPath);

    if(stat.isFile()) return [inputPath];

    const results : string[] = [];

    for(const dir of fs.readdirSync(inputPath, { withFileTypes: true })){
        if(dir.name === ".mygit") continue;
        const fullPath = path.join(inputPath, dir.name);
        if(dir.isDirectory() && fs.existsSync(path.join(fullPath, ".mygit"))) continue;
        results.push(...expandPaths(fullPath));
    }

    return results;
}

export function cmdAdd(args : string[]){
    const repo = Repository.open();

    repo.index.load();

    for(const arg of args){
        const resolvedPaths = expandPaths(arg);

        for(const filePath of resolvedPaths){
            const normalized = filePath.split(path.sep).join("/");
            const content = fs.readFileSync(filePath);
            const blob = makeBlob(content);
            const hash = repo.store.write(blob);

            if(repo.index.getHash(normalized) === hash) continue; // already up to date

            repo.index.stage(normalized, hash);
            console.log(`staged: ${normalized}`);
        }
    }

    repo.index.save();

}