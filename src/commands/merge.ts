import * as fs   from "fs"
import * as path from "path"
import { Repository }                        from "../repo.js";
import { findLCA, mergeText, makeMergeCommit } from "../merge.js";
import { parseCommit, makeBlob }             from "../objects.js";
import { readGlobalConfig }                  from "../config.js";

export function cmdMerge(args : string[]){
    const branchName = args[0];
    if(!branchName){
        console.error("usage: mygit merge <branch>");
        return;
    }

    const repo = Repository.open();

    const ourHash   = repo.refs.headCommit();
    const theirHash = repo.refs.readBranch(branchName);

    if(!ourHash){
        console.error("no commits on current branch");
        return;
    }
    if(!theirHash){
        console.error(`branch '${branchName}' not found`);
        return;
    }
    if(ourHash === theirHash){
        console.log("already up to date");
        return;
    }

    const lca = findLCA(ourHash, theirHash, repo);
    if(!lca){
        console.error("heads have no common ancestor - cannot merge");
        return;
    }

    if(lca === ourHash){
        const branch = repo.refs.headBranch()!;
        repo.refs.writeBranch(branch, theirHash);
        const commit = parseCommit(repo.store.read(theirHash));
        repo.restoreTree(commit.tree, repo.root);

        repo.index.load();
        for(const p of [...repo.index.all().keys()])
            repo.index.remove(p);
        for(const [p, h] of repo.treeToEntries(commit.tree, ""))
            repo.index.stage(p, h);
        repo.index.save();

        console.log(`Fast-forward → ${theirHash.slice(0, 7)}`);
        return;
    }

    // theirs is already an ancestor of ours
    if(lca === theirHash){
        console.log("already up to date");
        return;
    }

    // 3 way merge
    const baseFiles = repo.treeToEntries(parseCommit(repo.store.read(lca)).tree,"");
    const ourFiles = repo.treeToEntries(parseCommit(repo.store.read(ourHash)).tree,"");
    const theirFiles = repo.treeToEntries(parseCommit(repo.store.read(theirHash)).tree,"");

    const readBlob = (hash : string | null) => hash ? repo.store.read(hash).data.toString("utf8") : "";

    repo.index.load();
    let hasConflict = false;

    const allPaths = new Set([
        ...baseFiles.keys(),
        ...ourFiles.keys(),
        ...theirFiles.keys(),
    ]);

    for(const filePath of allPaths){
        const baseH = baseFiles.get(filePath)  ?? null;
        const ourH = ourFiles.get(filePath)   ?? null;
        const theirH = theirFiles.get(filePath) ?? null;

        const fullPath = path.join(repo.root, filePath);

        // deletion cases — mergeText can't handle a null hash
        if(!ourH && !theirH)           { repo.index.remove(filePath); if(fs.existsSync(fullPath)) fs.unlinkSync(fullPath); continue; }
        if(ourH === baseH  && !theirH) { repo.index.remove(filePath); if(fs.existsSync(fullPath)) fs.unlinkSync(fullPath); continue; }
        if(theirH === baseH && !ourH)  { repo.index.remove(filePath); if(fs.existsSync(fullPath)) fs.unlinkSync(fullPath); continue; }

        // identical on both sides — nothing to do
        if(ourH === theirH) continue;

        // mergeText handles: only-ours-changed, only-theirs-changed, both-changed
        const { text, hasConflict: conflict } = mergeText(
            readBlob(baseH), readBlob(ourH), readBlob(theirH)
        );
        fs.mkdirSync(path.dirname(fullPath), { recursive: true });
        fs.writeFileSync(fullPath, text);

        if(conflict){
            console.log(`CONFLICT (content): ${filePath}`);
            hasConflict = true;
        }else{
            const hash = repo.store.write(makeBlob(text));
            repo.index.stage(filePath, hash);
        }
    }

    repo.index.save();

    if(hasConflict){
        console.log("\nAutomatic merge failed - fix conflicts then commit.");
        return;
    }

    // merge commit 
    const cfg = readGlobalConfig();
    const author = cfg.username ?? "unknown";
    const email = cfg.username ? `${cfg.username}@mygit` : "unknown@mygit";

    const treeHash = repo.writeTree();
    const commit = makeMergeCommit(treeHash, ourHash, theirHash, author, email, `Merge branch '${branchName}'`);
    const commitHash = repo.store.write(commit);

    const branch = repo.refs.headBranch()!;
    repo.refs.writeBranch(branch, commitHash);

    console.log(`Merged '${branchName}' → ${commitHash.slice(0, 7)}`);
}
