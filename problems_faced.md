# Problems Faced

## Day 2 — utils.ts (sha1, compress, decompress)

---

### 1. `require` without assignment
**Problem:** Wrote `require("crypto")` without storing it in a variable. `crypto` was never defined, so `crypto.createHash(...)` crashed.

**Fix:**
```typescript
const crypto = require("crypto");  // CommonJS way
// or
import * as crypto from "crypto";  // ES module way (correct)
```

---

### 2. Decompressing uncompressed data
**Problem:** Called `decompress(Buffer.from("Hello"))` directly. `decompress` expects already-compressed bytes, not raw text. zlib threw `Z_DATA_ERROR: incorrect header check`.

**Fix:** Always compress first, then decompress the result:
```typescript
const compressed = compress(Buffer.from("Hello"));
const decompressed = decompress(compressed);  // pass compressed, not raw
```

---

### 3. Missing quotes in import path
**Problem:** Wrote `import { sha1 } from ../src/utils` — no quotes around the path, which is a syntax error.

**Fix:**
```typescript
import { sha1, compress, decompress } from "../src/utils.js";
```

---

### 4. Functions not exported from utils.ts
**Problem:** `test_utils.ts` tried to import functions that weren't exported. The import silently failed.

**Fix:** Add `export` to each function in `utils.ts`:
```typescript
export function sha1(...) { ... }
export function compress(...) { ... }
export function decompress(...) { ... }
```

---

### 5. Mixing CommonJS and ES module syntax
**Problem:** Used `require(...)` and `module.exports = {...}` alongside `import` and `export` in the same file. These are two different module systems and can't be mixed.

**Fix:** Pick one. Since the project uses `import`/`export`, remove all `require` and `module.exports` and use only ES module syntax.

---

### 6. `rootDir` too narrow in tsconfig.json
**Problem:** `tsconfig.json` had `"rootDir": "./src"` but test files were in `./test`. TypeScript refused to process files outside `rootDir`.

**Fix:**
```json
"rootDir": "."
```

---

### 7. Missing `"type": "module"` in package.json
**Problem:** Without this field, Node.js treats all files as CommonJS by default. TypeScript with `verbatimModuleSyntax` then blocked all `import`/`export` statements with errors like *"ECMAScript imports cannot be written in a CommonJS file"*.

**Fix:** Add to `package.json`:
```json
"type": "module"
```

---

### 8. `ts-node` doesn't support ES modules
**Problem:** Running `npx ts-node test/test_utils.ts` threw `Cannot find module '...utils.js'` because `ts-node` doesn't resolve `.js` imports to `.ts` files in ESM mode.

**Fix:** Use `tsx` instead:
```
npx tsx test/test_utils.ts
```
`tsx` handles ES modules automatically with no extra config.

---

## Day 4 — objects.ts part 1 (types + hashing)

### Key Concepts

**Git object types**
Git has 4 object types: `blob`, `tree`, `commit`, `tag`. Every object is identified by its SHA1 hash.

**Git object storage format**
Git doesn't hash just the raw content. It wraps it in a header first:
```
"type size\0data"
```
Example for `"hello\n"` (6 bytes):
```
"blob 6\0hello\n"
```
The SHA1 of this full string is the object's hash. That's what `storeBytes` builds.

**Why hash the header too?**
So that a blob and a tree with the same raw bytes get different hashes. The type is part of the identity.

**`makeBlob`**
A blob is just raw file content wrapped in a `GitObject`. No metadata — just the bytes.
```typescript
makeBlob("hello\n") → { type: "blob", data: Buffer("hello\n") }
```

**Verifying your implementation**
The hash of `"hello\n"` is always `ce013625030ba8dba906f756967f9e9ca394464a` in real git. You can verify with:
```
echo "hello" | git hash-object --stdin
```
If your output matches, your implementation is correct.

**`TreeEntry` is a pointer, not a node**
A `TreeEntry` has a `mode`, `name`, and `hash`. The hash points to either a blob (file) or another tree (subdirectory). The entry itself is just a row in a directory listing.

| mode | points to |
|---|---|
| `100644` | blob (regular file) |
| `040000` | tree (subdirectory) |

---

## Day 5 — objects.ts part 2 (makeTree + makeCommit)

### Key Concepts

**Why tree format is binary but commit format is text**
- Tree objects store hashes as 20 raw bytes (not 40 hex chars) to save space. A directory with many files would be huge otherwise.
- Commit objects are plain readable text because they're small and humans may need to read them directly.

**`makeTree` binary format**
For each entry:
```
"mode name\0" + 20 raw bytes (SHA1 hash)
```
The `\0` separates the name from the hash. The hash is converted from 40 hex chars to 20 binary bytes:
```typescript
Buffer.from(entry.hash, "hex")  // "hex" tells Buffer to decode as hex
```

**`makeCommit` text format**
```
tree <treeHash>
parent <parentHash>      ← optional, omitted for the very first commit
author Name <email> timestamp +0000
committer Name <email> timestamp +0000
                         ← blank line required
commit message
```
The blank line between headers and message is mandatory — git uses it to know where headers end.

**Parent hash is optional**
The first commit in a repo has no parent. Every commit after that has at least one. Merge commits have two parents. That's how git builds the commit history chain.

**Timestamp format**
Git stores time as Unix timestamp (seconds since 1970) + timezone offset:
```
1234567890 +0000
```

---

## Day 25 — diff.ts (Myers diff algorithm)

### 1. Off-by-one in hunk line numbers
**Problem:** Unified diff output showed wrong `@@ -X,Y +X,Y @@` line numbers — they were 0-indexed instead of 1-indexed.

**Fix:** Add 1 when computing hunk start lines since diff output is 1-based:
```typescript
const aStart = aLine + 1;
const bStart = bLine + 1;
```

---

### 2. `mygit add .` re-staging unchanged files
**Problem:** Every `mygit add .` re-staged every file even if nothing changed, making the index dirty when it shouldn't be.

**Root cause:** The add command hashed the file and staged it without checking if the index already had that hash.

**Fix:** Skip staging if the hash already matches what's in the index:
```typescript
if(repo.index.getHash(normalized) === hash) continue;
```

---

## Day 26 — merge.ts (3-way merge + LCA)

### 1. `mergeText` logic was inverted
**Problem:** When only one side changed a line, the merge was taking the wrong side. Files that should have merged cleanly were producing conflict markers.

**Root cause:** The condition `baseLine === oursLine` means *we* didn't change it — so we should take *theirs*. The original code was taking ours instead.

**Fix:**
```typescript
if(baseLine === oursLine)   result += theirsLine + "\n";  // only theirs changed
if(baseLine === theirsLine) result += oursLine   + "\n";  // only ours changed
```

---

### 2. `makeMergeCommit` timestamp had a space
**Problem:** Merge commits showed garbled author timestamps. Git was rejecting the commit format.

**Root cause:** The timestamp was written as `"+ 0000"` (space before 0000) instead of `"+0000"`.

**Fix:**
```typescript
const ts = `${Math.floor(Date.now() / 1000)} +0000`;  // no space
```

---

### 3. Merge command was calling `mergeText` with tree hashes instead of file content
**Problem:** The 3-way merge section was passing tree hashes directly to `mergeText` instead of iterating per-file and passing blob content.

**Fix:** Rewrote the 3-way section to iterate `allPaths`, read each blob, and call `mergeText` per file.

---

### 4. Redundant per-file cases in merge loop
**Problem:** The merge loop had explicit cases for "only ours changed" and "only theirs changed" — but `mergeText` already handles these. The extra branches were dead code.

**Fix:** Kept only the deletion cases and the `ourH === theirH` (both identical) skip. Everything else falls through to a single `mergeText` call.

---

### 5. UTF-16 file showing NUL bytes in merge output
**Problem:** After merging, a file showed garbled content with NUL bytes (`\0`) everywhere.

**Root cause:** The file was saved by the editor as UTF-16 (with BOM). When read as UTF-8, every character becomes two bytes — the second byte being `\0`. Not a merge bug.

**Fix:** Re-save the file as UTF-8. Real git detects null bytes and refuses to text-merge binary files entirely.

---

## Day 27 — reset.ts

### 1. `HEAD~N` syntax not supported initially
**Problem:** `mygit reset HEAD~2` threw "commit not found" because the resolver only handled raw hashes.

**Fix:** Added `resolveTarget()` which regex-matches `HEAD~N`, then calls `walkBack()` to traverse N parent links:
```typescript
const tildeMatch = target.match(/^HEAD~(\d+)$/i);
if(tildeMatch) return walkBack(headHash, parseInt(tildeMatch[1]!), repo);
```

---

### 2. Hard reset leaving extra files on disk
**Problem:** After `--hard` reset to an older commit, files added in newer commits were still on disk.

**Fix:** Added `cleanDir()` which walks the working tree after `restoreTree` and deletes any file not present in the target commit's tree.

---

## Day 27 — cherrypick.ts

### 1. Cherry-pick applying to files the commit never touched
**Problem:** Cherry-pick was running `mergeText` on every file in the repo, not just files the cherry-picked commit changed.

**Root cause:** The loop was iterating all paths without checking whether the commit actually modified each file.

**Fix:** Skip any file where `baseH === theirH` — if the cherry-picked commit's parent and the commit itself have the same hash for a file, that file wasn't touched:
```typescript
if(baseH === theirH) continue;
```

---

## Day 27 — stash.ts

### 1. Stash not removing newly added (untracked) files after save
**Problem:** After `mygit stash save`, newly added files that weren't in HEAD were still on disk.

**Root cause:** `restoreTree` only writes files from HEAD — it doesn't know about files that exist on disk but aren't in HEAD.

**Fix:** After restoring the HEAD tree, explicitly delete any file that was stashed but has no entry in HEAD:
```typescript
if(!headFiles.has(filePath)) fs.unlinkSync(fullPath);
```
