# mygit — Complete Dry Run

All commands traced from function call → disk write → final state.

**Sample project structure used throughout:**
```
myproject/
├── hello.txt         ("Hello World!\n")
├── README.md         ("# My Project\n")
└── src/
    ├── main.ts       ("console.log('hi')\n")
    └── utils.ts      ("export const x = 1\n")
```

---

## `mygit init`

**Call:** `cmdInit([])`

```
Repository.init(".")
  fs.mkdirSync(".mygit/objects",        { recursive: true })
  fs.mkdirSync(".mygit/refs/heads",     { recursive: true })
  fs.writeFileSync(".mygit/HEAD",       "ref: refs/heads/main\n")
  fs.writeFileSync(".mygit/config",     "[core]\n\trepositoryformatversion = 0\n")
  return new Repository(".")
```

**Disk after:**
```
.mygit/
├── HEAD            → "ref: refs/heads/main\n"
├── config          → "[core]\n\trepositoryformatversion = 0\n"
├── objects/        (empty)
└── refs/
    └── heads/      (empty — no branches yet, main doesn't exist until first commit)
```

---

## `mygit add hello.txt` (single file)

**Call:** `cmdAdd(["hello.txt"])`

```
repo = Repository.open()
  └─ walks up from cwd, finds ".mygit" → returns new Repository(".")

repo.index.load()
  └─ reads ".mygit/index" → file doesn't exist yet → Map stays empty

expandPaths("hello.txt")
  └─ fs.statSync("hello.txt").isFile() → true
  └─ returns ["hello.txt"]

─── for "hello.txt" ───

content = fs.readFileSync("hello.txt")
  └─ Buffer <48 65 6c 6c 6f 20 57 6f 72 6c 64 21 0a>   (13 bytes)

blob = makeBlob(content)
  └─ header  = "blob 13\0"
  └─ data    = Buffer.concat([header, content])
  └─ returns { type: "blob", data: Buffer("blob 13\0Hello World!\n") }

hash = store.write(blob)
  └─ sha1(blob.data) → "8ab686..."  (40 hex chars)
  └─ compress(blob.data) → zlib deflated Buffer
  └─ dir  = ".mygit/objects/8a"
  └─ file = ".mygit/objects/8a/b686..."
  └─ fs.mkdirSync(dir, { recursive: true })
  └─ fs.writeFileSync(file, compressed)
  └─ returns "8ab686..."

normalized = "hello.txt"   (no path.sep, already forward slash)

repo.index.stage("hello.txt", "8ab686...")
  └─ this.entries.set("hello.txt", "8ab686...")

repo.index.save()
  └─ writes ".mygit/index":
     "8ab686... hello.txt\n"
```

**Disk after:**
```
.mygit/
├── index           → "8ab686... hello.txt\n"
└── objects/
    └── 8a/
        └── b686...  (zlib compressed blob)
```

---

## `mygit add src/` (folder — recursive)

**Call:** `cmdAdd(["src"])`

```
repo.index.load()
  └─ reads ".mygit/index" → Map { "hello.txt" → "8ab686..." }

expandPaths("src")
  └─ fs.statSync("src").isFile() → false (it's a directory)
  └─ fs.readdirSync("src", { withFileTypes: true })
       → [{ name: "main.ts", isDirectory: false },
          { name: "utils.ts", isDirectory: false }]

  ─── entry: main.ts ───
  └─ fullPath = "src/main.ts"
  └─ expandPaths("src/main.ts")
       └─ isFile() → true → returns ["src/main.ts"]

  ─── entry: utils.ts ───
  └─ fullPath = "src/utils.ts"
  └─ expandPaths("src/utils.ts")
       └─ isFile() → true → returns ["src/utils.ts"]

  └─ returns ["src/main.ts", "src/utils.ts"]

─── for "src/main.ts" ───

content = fs.readFileSync("src/main.ts")   → Buffer (20 bytes)
blob    = makeBlob(content)
  └─ data = Buffer("blob 20\0console.log('hi')\n")
hash    = store.write(blob)
  └─ sha1 → "3fa1b2..."
  └─ writes ".mygit/objects/3f/a1b2..."

normalized = "src/main.ts"   (path.sep is "\" on Windows → split+join → "src/main.ts")
repo.index.stage("src/main.ts", "3fa1b2...")

─── for "src/utils.ts" ───

content = fs.readFileSync("src/utils.ts")  → Buffer (20 bytes)
blob    = makeBlob(content)
hash    = store.write(blob)
  └─ sha1 → "cc92d1..."
  └─ writes ".mygit/objects/cc/92d1..."

repo.index.stage("src/utils.ts", "cc92d1...")

repo.index.save()
  └─ writes ".mygit/index":
     "8ab686... hello.txt\n"
     "3fa1b2... src/main.ts\n"
     "cc92d1... src/utils.ts\n"
```

**Disk after:**
```
.mygit/
├── index
│     "8ab686... hello.txt"
│     "3fa1b2... src/main.ts"
│     "cc92d1... src/utils.ts"
└── objects/
    ├── 8a/b686...   (hello.txt blob)
    ├── 3f/a1b2...   (src/main.ts blob)
    └── cc/92d1...   (src/utils.ts blob)
```

---

## `mygit add README.md`

Same as single file above. After:

```
.mygit/index:
  "8ab686... hello.txt"
  "d4e5f6... README.md"
  "3fa1b2... src/main.ts"
  "cc92d1... src/utils.ts"
```

---

## `mygit commit -m "initial commit"`

**Call:** `cmdCommit(["-m", "initial commit"])`

```
repo = Repository.open()
repo.index.load()
  └─ Map {
       "hello.txt"    → "8ab686...",
       "README.md"    → "d4e5f6...",
       "src/main.ts"  → "3fa1b2...",
       "src/utils.ts" → "cc92d1..."
     }

treeHash = repo.writeTree()
  └─ calls buildTree(entries, "")

─── buildTree(allEntries, "") ───

  scanning entries with prefix "":
    "hello.txt"    → no slash after prefix → direct file  → treeEntries.push({ mode:"100644", name:"hello.txt",   hash:"8ab686..." })
    "README.md"    → no slash after prefix → direct file  → treeEntries.push({ mode:"100644", name:"README.md",   hash:"d4e5f6..." })
    "src/main.ts"  → has slash → subdir "src" → subdirs.set("src", Map{ "src/main.ts" → "3fa1b2..." })
    "src/utils.ts" → has slash → subdir "src" → subdirs.get("src").set("src/utils.ts", "cc92d1...")

  ─── recurse into "src" ───
  buildTree({ "src/main.ts"→"3fa1b2...", "src/utils.ts"→"cc92d1..." }, "src/")

    scanning entries with prefix "src/":
      "src/main.ts"  → rest = "main.ts"  → no slash → direct file → treeEntries.push({ mode:"100644", name:"main.ts",  hash:"3fa1b2..." })
      "src/utils.ts" → rest = "utils.ts" → no slash → direct file → treeEntries.push({ mode:"100644", name:"utils.ts", hash:"cc92d1..." })

    subdirs = empty

    sort by name: [main.ts, utils.ts]

    srcTree = makeTree([
      { mode:"100644", name:"main.ts",  hash:"3fa1b2..." },
      { mode:"100644", name:"utils.ts", hash:"cc92d1..." }
    ])
      └─ encodes each entry as: "100644 main.ts\0" + 20 raw bytes of hash
      └─ header = "tree <size>\0"
      └─ data = Buffer.concat([header, ...entries])

    store.write(srcTree)
      └─ sha1 → "a7f3c2..."
      └─ writes ".mygit/objects/a7/f3c2..."   ← src/ tree object

    returns "a7f3c2..."

  back in root buildTree:
    treeEntries.push({ mode:"040000", name:"src", hash:"a7f3c2..." })

  sort by name: [README.md, hello.txt, src]

  rootTree = makeTree([
    { mode:"100644", name:"README.md",  hash:"d4e5f6..." },
    { mode:"100644", name:"hello.txt",  hash:"8ab686..." },
    { mode:"040000", name:"src",        hash:"a7f3c2..." }
  ])

  store.write(rootTree)
    └─ sha1 → "b9e4d1..."
    └─ writes ".mygit/objects/b9/e4d1..."   ← root tree object

  returns "b9e4d1..."

─── back in cmdCommit ───

parentHash = repo.refs.headCommit()
  └─ reads ".mygit/HEAD" → "ref: refs/heads/main\n"
  └─ reads ".mygit/refs/heads/main" → file doesn't exist → returns undefined

commit = makeCommit({
  tree:    "b9e4d1...",
  parent:  undefined,
  author:  "mygit user <user@mygit.dev>",
  message: "initial commit"
})
  └─ data = "tree b9e4d1...\nauthor mygit user...\n\ninitial commit\n"
  └─ returns { type: "commit", data: Buffer(...) }

commitHash = store.write(commit)
  └─ sha1 → "f1a2b3..."
  └─ writes ".mygit/objects/f1/a2b3..."   ← commit object

repo.refs.writeBranch("main", "f1a2b3...")
  └─ writes ".mygit/refs/heads/main" → "f1a2b3...\n"
```

**Disk after:**
```
.mygit/
├── HEAD                   → "ref: refs/heads/main\n"
├── index                  → (unchanged)
├── objects/
│   ├── 8a/b686...         blob: hello.txt content
│   ├── d4/e5f6...         blob: README.md content
│   ├── 3f/a1b2...         blob: src/main.ts content
│   ├── cc/92d1...         blob: src/utils.ts content
│   ├── a7/f3c2...         tree: src/ directory
│   ├── b9/e4d1...         tree: root directory
│   └── f1/a2b3...         commit: "initial commit"
└── refs/
    └── heads/
        └── main           → "f1a2b3...\n"
```

**Object graph:**
```
commit f1a2b3
  └── tree b9e4d1  (root)
        ├── blob 8ab686   hello.txt
        ├── blob d4e5f6   README.md
        └── tree a7f3c2   src/
              ├── blob 3fa1b2   main.ts
              └── blob cc92d1   utils.ts
```

---

## `mygit log`

**Call:** `cmdLog()`

```
repo.getLog()
  └─ hash = repo.refs.headCommit()
       └─ HEAD → "ref: refs/heads/main"
       └─ reads ".mygit/refs/heads/main" → "f1a2b3..."

  iteration 1: hash = "f1a2b3..."
    obj    = store.read("f1a2b3...")  → decompress → parse
    commit = parseCommit(obj)
      └─ { tree: "b9e4d1...", parent: undefined, author: "mygit user...", message: "initial commit" }
    log.push({ hash: "f1a2b3...", author: "mygit user...", message: "initial commit" })
    hash = commit.parent → undefined → loop ends

  returns [{ hash: "f1a2b3...", author: "...", message: "initial commit" }]
```

**Output:**
```
f1a2b3...  mygit user  initial commit
```

---

## Second commit (to show parent chain)

After editing `hello.txt` and running `mygit add hello.txt` + `mygit commit -m "update hello"`:

```
new blob for hello.txt → "9bc4d5..."  (different content = different hash)

buildTree → new root tree (hello.txt now points to 9bc4d5)
  └─ new root tree hash → "c2f3e4..."

makeCommit({
  tree:   "c2f3e4...",
  parent: "f1a2b3...",    ← previous commit
  ...
})
  └─ commit hash → "e5d6a7..."

refs/heads/main → "e5d6a7...\n"
```

**Object graph:**
```
commit e5d6a7  "update hello"
  └── parent: commit f1a2b3  "initial commit"
  └── tree c2f3e4  (root)
        ├── blob 9bc4d5   hello.txt  (new)
        ├── blob d4e5f6   README.md  (reused — same hash)
        └── tree a7f3c2   src/       (reused — src unchanged)
```

**Key insight:** unchanged files/dirs are **reused by hash** — no duplicate storage.

---

## Commit chain — how all commits are linked

Every commit object stores the hash of the **previous commit** as its `parent` field.
This makes the commit history a **singly linked list**, where HEAD is the head of the list.

```
HEAD → refs/heads/main → "e5d6a7..."

e5d6a7  "update hello"      parent → f1a2b3
f1a2b3  "second commit"     parent → c1b2a3
c1b2a3  "initial commit"    parent → undefined   ← first commit, no parent
```

**What a commit object actually contains on disk:**

```
commit 180\0
tree   c2f3e4...          ← snapshot of all files at this point in time
parent f1a2b3...          ← hash of the previous commit (missing on first commit)
author mygit user <user@mygit.dev>
                          ← blank line
update hello              ← commit message
```

**How `getLog()` traverses the chain:**

```
hash = headCommit()  →  "e5d6a7..."

while(hash):

  iteration 1:
    store.read("e5d6a7...")  →  { type:"commit", data: "...parent f1a2b3...\n..." }
    parseCommit()            →  { message:"update hello", parent:"f1a2b3..." }
    log.push(...)
    hash = "f1a2b3..."       ← follow the parent pointer

  iteration 2:
    store.read("f1a2b3...")  →  { type:"commit", data: "...parent c1b2a3...\n..." }
    parseCommit()            →  { message:"second commit", parent:"c1b2a3..." }
    log.push(...)
    hash = "c1b2a3..."

  iteration 3:
    store.read("c1b2a3...")  →  { type:"commit", data: "...no parent line...\n..." }
    parseCommit()            →  { message:"initial commit", parent:undefined }
    log.push(...)
    hash = undefined         ← loop ends

returns [
  { hash:"e5d6a7...", message:"update hello"   },
  { hash:"f1a2b3...", message:"second commit"  },
  { hash:"c1b2a3...", message:"initial commit" },
]
```

**Visual:**

```
[HEAD]
  │
  ▼
┌─────────────────────────────┐
│ commit e5d6a7               │
│ tree:   c2f3e4...           │
│ parent: f1a2b3... ──────────┼──────►┌─────────────────────────────┐
│ msg:    "update hello"      │       │ commit f1a2b3               │
└─────────────────────────────┘       │ tree:   b9e4d1...           │
                                      │ parent: c1b2a3... ──────────┼──► ...
                                      │ msg:    "second commit"     │
                                      └─────────────────────────────┘
```

The `parent` field is the only thing connecting commits — there is no array or index.
To get commit number 100, you must follow 99 parent pointers from HEAD.
This is why `git log` can be slow on repos with thousands of commits.

---

## `mygit status`

**Call:** `cmdStatus()`

Scenario: `hello.txt` edited on disk but not staged. `newfile.ts` exists on disk but never added.

```
repo.index.load()
  └─ Map {
       "hello.txt"    → "8ab686..."   (old hash)
       "README.md"    → "d4e5f6..."
       "src/main.ts"  → "3fa1b2..."
       "src/utils.ts" → "cc92d1..."
     }

headHash = repo.refs.headCommit() → "f1a2b3..."
headFiles = treeToEntries("b9e4d1...", "")
  └─ parseTree root → recurse into src/
  └─ Map {
       "hello.txt"    → "8ab686...",
       "README.md"    → "d4e5f6...",
       "src/main.ts"  → "3fa1b2...",
       "src/utils.ts" → "cc92d1..."
     }

─── Changes to be committed ───
for each [filePath, hash] in indexMap:
  "hello.txt":    headFiles.has("hello.txt") = true, hash same → skip
  "README.md":    same → skip
  "src/main.ts":  same → skip
  "src/utils.ts": same → skip
(nothing staged differently from HEAD)

─── Changes not staged for commit ───
for each [filePath] in indexMap:
  "hello.txt":
    fs.existsSync("hello.txt") → true
    hashFile("hello.txt") → makeBlob(readFileSync) → sha1 → "9bc4d5..."
    "9bc4d5..." !== "8ab686..." → print "  modified:   hello.txt"

  "README.md":    hash matches → skip
  "src/main.ts":  hash matches → skip
  "src/utils.ts": hash matches → skip

─── Untracked files ───
walkDir(".")
  └─ finds: hello.txt, README.md, src/main.ts, src/utils.ts, newfile.ts
for each:
  "hello.txt":    indexMap.has → skip
  "README.md":    indexMap.has → skip
  "src/main.ts":  indexMap.has → skip
  "src/utils.ts": indexMap.has → skip
  "newfile.ts":   indexMap.has → false → print "  newfile.ts"
```

**Output:**
```
Changes to be committed:

Changes not staged for commit:
  modified:   hello.txt

Untracked files:
  newfile.ts
```

---

## `mygit branch feature`

**Call:** `cmdBranch(["feature"])`

```
repo.refs.headCommit() → "f1a2b3..."

repo.refs.writeBranch("feature", "f1a2b3...")
  └─ fs.writeFileSync(".mygit/refs/heads/feature", "f1a2b3...\n")
```

**Disk after:**
```
.mygit/refs/heads/
├── main     → "f1a2b3...\n"
└── feature  → "f1a2b3...\n"   ← same commit, new pointer
```

HEAD still points to main — branch is just a new text file.

---

## `mygit checkout feature`

**Call:** `cmdCheckout(["feature"])`

Scenario: on main, switching to feature. Both point to same commit here, but assume main has one extra commit so they differ.

```
repo.refs.readBranch("feature")
  └─ reads ".mygit/refs/heads/feature" → "f1a2b3..."

─── Step 1: delete current branch files ───
currentHash = repo.refs.headCommit() → "e5d6a7..."  (main, one ahead)
currentCommit = parseCommit(store.read("e5d6a7..."))
  └─ tree: "c2f3e4..."

currentFiles = treeToEntries("c2f3e4...", "")
  └─ Map { "hello.txt", "README.md", "src/main.ts", "src/utils.ts" }

for each filePath:
  fs.existsSync("hello.txt")    → true → fs.unlinkSync("hello.txt")
  fs.existsSync("README.md")    → true → fs.unlinkSync("README.md")
  fs.existsSync("src/main.ts")  → true → fs.unlinkSync("src/main.ts")
  fs.existsSync("src/utils.ts") → true → fs.unlinkSync("src/utils.ts")

─── Step 2: restore target branch files ───
targetCommit = parseCommit(store.read("f1a2b3..."))
  └─ tree: "b9e4d1..."

repo.restoreTree("b9e4d1...", ".")
  └─ parseTree(store.read("b9e4d1..."))
       entries: [README.md→d4e5f6, hello.txt→8ab686, src→a7f3c2]

  entry: README.md (mode 100644)
    fullPath = "./README.md"
    blob = store.read("d4e5f6...")
    fs.writeFileSync("./README.md", blob.data)

  entry: hello.txt (mode 100644)
    fullPath = "./hello.txt"
    blob = store.read("8ab686...")
    fs.writeFileSync("./hello.txt", blob.data)   ← original content restored

  entry: src (mode 040000)
    fullPath = "./src"
    fs.mkdirSync("./src", { recursive: true })
    restoreTree("a7f3c2...", "./src")
      └─ parseTree → [main.ts→3fa1b2, utils.ts→cc92d1]
      └─ fs.writeFileSync("./src/main.ts",  blob.data)
      └─ fs.writeFileSync("./src/utils.ts", blob.data)

─── Step 3: rebuild index ───
newFiles = treeToEntries("b9e4d1...", "")
  └─ Map { hello.txt→8ab686, README.md→d4e5f6, src/main.ts→3fa1b2, src/utils.ts→cc92d1 }

for each [filePath, hash]:
  repo.index.stage(filePath, hash)

repo.index.save()
  └─ writes ".mygit/index" with feature branch's file hashes

repo.refs.setHeadBranch("feature")
  └─ fs.writeFileSync(".mygit/HEAD", "ref: refs/heads/feature\n")
```

**Disk after:**
```
.mygit/HEAD  → "ref: refs/heads/feature\n"
.mygit/index → file hashes from feature branch's tree

working directory → files from feature branch restored
```

---

## `mygit push http://localhost:3000`

**Call:** `cmdPush(["http://localhost:3000"])`

```
repo = Repository.open()
branch  = repo.refs.headBranch() → "feature"
localTip = repo.refs.headCommit() → "f1a2b3..."

─── Step 1: what does server have? ───
httpRequest("http://localhost:3000/refs?name=feature", "GET")
  └─ server reads its refs/heads/feature → "" (doesn't exist)
  └─ remoteHash = ""

stop = new Set()   (empty — server has nothing)

─── Step 2: compute objects to send ───
repo.reachable("f1a2b3...", stop)

  queue = ["f1a2b3..."]
  visited = {}

  pop "f1a2b3..."
    not in visited, not in stop → add to visited
    obj.type = "commit"
    commit = parseCommit → { tree: "b9e4d1...", parent: undefined }
    queue.push("b9e4d1...")          ← root tree
    no parent → skip

  pop "b9e4d1..."
    type = "tree"
    entries = [README.md→d4e5f6, hello.txt→8ab686, src→a7f3c2]
    queue.push("d4e5f6...", "8ab686...", "a7f3c2...")

  pop "a7f3c2..."
    type = "tree"
    entries = [main.ts→3fa1b2, utils.ts→cc92d1]
    queue.push("3fa1b2...", "cc92d1...")

  pop "cc92d1..."   type = "blob" → no children, just add to visited
  pop "3fa1b2..."   type = "blob" → add to visited
  pop "8ab686..."   type = "blob" → add to visited
  pop "d4e5f6..."   type = "blob" → add to visited

  visited = { f1a2b3, b9e4d1, d4e5f6, 8ab686, a7f3c2, 3fa1b2, cc92d1 }
                commit  root    README  hello   src/    main    utils

─── Step 3: serialize ───
payload = {
  ref:     "feature",
  old:     "",
  new:     "f1a2b3...",
  objects: [
    { hash: "f1a2b3...", type: "commit", data: "<base64>" },
    { hash: "b9e4d1...", type: "tree",   data: "<base64>" },
    { hash: "d4e5f6...", type: "blob",   data: "<base64>" },
    { hash: "8ab686...", type: "blob",   data: "<base64>" },
    { hash: "a7f3c2...", type: "tree",   data: "<base64>" },
    { hash: "3fa1b2...", type: "blob",   data: "<base64>" },
    { hash: "cc92d1...", type: "blob",   data: "<base64>" },
  ]
}

─── Step 4: server receives POST /push ───
server:
  current = refs.readBranch("feature") → ""
  body.old = "" → matches → proceed (compare-and-swap passed)

  for each object:
    store.write({ type, data: Buffer.from(data, "base64") })
    → writes 7 objects into server's .mygit/objects/

  refs.writeBranch("feature", "f1a2b3...")
  → server now has feature branch pointing to same commit

  returns { ok: true }
```

**Server disk after:**
```
server-repo/.mygit/
├── objects/
│   ├── f1/a2b3...   commit
│   ├── b9/e4d1...   root tree
│   ├── d4/e5f6...   README.md blob
│   ├── 8a/b686...   hello.txt blob
│   ├── a7/f3c2...   src/ tree
│   ├── 3f/a1b2...   main.ts blob
│   └── cc/92d1...   utils.ts blob
└── refs/heads/
    └── feature → "f1a2b3...\n"
```

---

## `mygit pull http://localhost:3000`

**Call:** `cmdPull(["http://localhost:3000", "main"])`

Scenario: server has 2 commits, client only has 1.

```
repo = Repository.open()
localTip = repo.refs.headCommit() → "f1a2b3..."
have = ["f1a2b3..."]

─── Step 1: POST /pull ───
payload = { ref: "main", have: ["f1a2b3..."] }

server receives POST /pull:
  tip  = refs.readBranch("main") → "e5d6a7..."   (server's tip)
  stop = new Set(["f1a2b3..."])                   (client already has this)

  hashes = reachable("e5d6a7...", stop)
    pop "e5d6a7..."   commit → tree "c2f3e4...", parent "f1a2b3..."
    push "c2f3e4...", "f1a2b3..."
    pop "f1a2b3..."   → in stop → skip
    pop "c2f3e4..."   tree → entries [hello.txt→9bc4d5, README.md→d4e5f6, src→a7f3c2]
    push "9bc4d5...", "d4e5f6...", "a7f3c2..."
    pop "a7f3c2..."   → already visited by client? No — add, push children
    ... (blob nodes added)
    
    visited = { e5d6a7, c2f3e4, 9bc4d5 }   ← only NEW objects
    (d4e5f6, a7f3c2, 3fa1b2, cc92d1 skipped — reachable from f1a2b3 which is in stop)

  returns { objects: [ {commit e5d6a7}, {tree c2f3e4}, {blob 9bc4d5} ] }

─── Step 2: write objects locally ───
for each raw of result.objects:
  obj = { type: raw.type, data: Buffer.from(raw.data, "base64") }
  repo.store.write(obj)
    → ".mygit/objects/e5/d6a7..."   (new commit)
    → ".mygit/objects/c2/f3e4..."   (new root tree)
    → ".mygit/objects/9b/c4d5..."   (updated hello.txt blob)

─── Step 3: update ref ───
remoteTip = httpRequest("/refs?name=main") → "e5d6a7..."
repo.refs.writeBranch("main", "e5d6a7...")
  └─ ".mygit/refs/heads/main" → "e5d6a7...\n"
```

**Client disk after:**
```
.mygit/
├── objects/
│   ├── (all previous objects)
│   ├── e5/d6a7...   new commit
│   ├── c2/f3e4...   new root tree
│   └── 9b/c4d5...   updated hello.txt
└── refs/heads/main → "e5d6a7...\n"

(working directory NOT updated — pull only updates objects + ref)
(need checkout to update disk files)
```

---

## `mygit clone http://localhost:3000 myrepo`

**Call:** `cmdClone(["http://localhost:3000", "myrepo"])`

```
─── Step 1: init fresh repo ───
Repository.init("myrepo")
  └─ creates myrepo/.mygit/  (empty)

process.chdir("myrepo")

─── Step 2: pull everything (have=[]) ───
cmdPull(["http://localhost:3000", "main"])
  have = []   → send empty → server sends ALL objects

  server.reachable("e5d6a7...", new Set())
    → visits every object: commits, trees, blobs — nothing in stop
    → returns all 9 objects

  write all 9 objects to myrepo/.mygit/objects/
  refs.writeBranch("main", "e5d6a7...")

─── Step 3: restore files to disk ───
tip    = repo.refs.readBranch("main") → "e5d6a7..."
commit = parseCommit(store.read("e5d6a7..."))
  └─ tree: "c2f3e4..."

repo.restoreTree("c2f3e4...", repo.root)
  └─ parseTree → [README.md, hello.txt, src/]
  └─ writes README.md, hello.txt to disk
  └─ recurse into src/ → writes main.ts, utils.ts

─── Step 4: rebuild index ───
files = treeToEntries("c2f3e4...", "")
  └─ Map { hello.txt→9bc4d5, README.md→d4e5f6, src/main.ts→3fa1b2, src/utils.ts→cc92d1 }

for each [filePath, hash]:
  repo.index.stage(filePath, hash)

repo.index.save()

repo.refs.setHeadBranch("main")
  └─ HEAD → "ref: refs/heads/main\n"
```

**Disk after (myrepo/):**
```
myrepo/
|── hello.txt          ← restored from blob 9bc4d5
├── README.md          ← restored from blob d4e5f6
├── src/
│   ├── main.ts        ← restored from blob 3fa1b2
│   └── utils.ts       ← restored from blob cc92d1
└── .mygit/
    ├── HEAD           → "ref: refs/heads/main\n"
    ├── index          → all 4 files tracked
    ├── objects/       → all 9 objects (identical to server)
    └── refs/heads/
        └── main       → "e5d6a7...\n"
```

---

## Object Reuse Summary

```
File unchanged across commits → same hash → same object file reused
                                         → zero extra disk space

hello.txt v1 → blob 8ab686  (commit 1)
hello.txt v2 → blob 9bc4d5  (commit 2)  ← new file, new hash

README.md     → blob d4e5f6  (both commits reuse this)
src/          → tree a7f3c2  (both commits reuse this, src unchanged)
src/main.ts   → blob 3fa1b2  (reused)
src/utils.ts  → blob cc92d1  (reused)
```

---

## Full Object Store After All Operations

```
.mygit/objects/
├── 8a/b686...   blob   hello.txt v1
├── 9b/c4d5...   blob   hello.txt v2
├── d4/e5f6...   blob   README.md
├── 3f/a1b2...   blob   src/main.ts
├── cc/92d1...   blob   src/utils.ts
├── a7/f3c2...   tree   src/ directory
├── b9/e4d1...   tree   root snapshot (commit 1)
├── c2/f3e4...   tree   root snapshot (commit 2)
├── f1/a2b3...   commit "initial commit"
└── e5/d6a7...   commit "update hello"
```

---

## `mygit diff`

**Call:** `cmdDiff([])`  *(working tree vs index — no flags)*

Scenario: `hello.txt` in the index says `"Hello World!\n"`, disk says `"Hello mygit!\n"`.

```
repo.index.load()
  └─ indexHash = index.getHash("hello.txt") → "8ab686..."

indexText = store.read("8ab686...").data.toString("utf8")
  └─ "Hello World!\n"

diskText = fs.readFileSync("hello.txt", "utf8")
  └─ "Hello mygit!\n"

unifiedDiff("Hello World!\n", "Hello mygit!\n", "hello.txt", "hello.txt")

─── myersForward(a, b) ───
  a = ["Hello World!"]   b = ["Hello mygit!"]
  D=0: extend diagonal k=0 → snake matches none → x=0,y=0
  D=1: k=-1 insert → x=0,y=1  no snake
       k=+1 delete → x=1,y=0  no snake
  D=2: k=0 → take max(k-1,k+1) → x=1,y=1  no snake → x≥N,y≥M → done
  trail = [snapshot@D=0, snapshot@D=1, snapshot@D=2]

─── buildChange (backtrack) ───
  d=2, x=1,y=1 → prevX=0,y=1 → y>prevY → ADD "Hello mygit!" bLine=1
  d=1, x=0,y=0 → DEL "Hello World!" aLine=1
  d=0 → stop (guard)

  changes (reversed) = [
    { op:"del", line:"Hello World!", aLine:1, bLine:1 },
    { op:"add", line:"Hello mygit!", aLine:1, bLine:1 },
  ]

─── unifiedDiff hunk ───
  aStart=1 aCount=1 bStart=1 bCount=1
  header: "@@ -1,1 +1,1 @@"
  output:
    "--- hello.txt"
    "+++ hello.txt"
    "@@ -1,1 +1,1 @@"
    "-Hello World!"
    "+Hello mygit!"
```

**Output:**
```diff
--- hello.txt
+++ hello.txt
@@ -1,1 +1,1 @@
-Hello World!
+Hello mygit!
```

---

## `mygit merge feature`

### Case 1 — Fast-forward

Scenario: `feature` is 2 commits ahead of `main`, no divergence.

```
ourHash   = refs.headCommit()           → "f1a2b3..."  (main)
theirHash = refs.readBranch("feature")  → "e5d6a7..."  (feature, ahead)

lca = findLCA("f1a2b3...", "e5d6a7...", repo)
  └─ BFS from e5d6a7 → f1a2b3 found in fromA set → LCA = "f1a2b3..."

lca === ourHash → fast-forward!

refs.writeBranch("main", "e5d6a7...")
  └─ ".mygit/refs/heads/main" → "e5d6a7...\n"

commit = parseCommit(store.read("e5d6a7..."))
repo.restoreTree(commit.tree, repo.root)
  └─ writes feature branch's files to disk

rebuild index from feature tree
```

**Output:** `Fast-forward → e5d6a7`

---

### Case 2 — 3-way merge (no conflict)

Scenario: `main` edited `shared.txt`, `feature` added `new.txt`. LCA is the common ancestor.

```
lca      → "abc123..."
ourHash  → "main-tip..."
theirHash→ "feat-tip..."

baseFiles  = treeToEntries(lcaCommit.tree,   "")  → { "shared.txt"→"h1" }
ourFiles   = treeToEntries(ourCommit.tree,   "")  → { "shared.txt"→"h2" }  ← main changed it
theirFiles = treeToEntries(theirCommit.tree, "")  → { "shared.txt"→"h1", "new.txt"→"h3" }

allPaths = { "shared.txt", "new.txt" }

─── "shared.txt" ───
  baseH="h1"  ourH="h2"  theirH="h1"
  ourH === theirH? no
  ourH === baseH? no     (we changed it)
  theirH === baseH? yes  → only ours changed → skip (already on disk)

─── "new.txt" ───
  baseH=null  ourH=null  theirH="h3"
  deletion cases? no
  ourH === theirH? no
  mergeText("", "", content_of_h3)
    → every line: baseLine==oursLine="" → take theirsLine → no conflict
  write new.txt to disk
  stage "new.txt" → "h3"

index.save()

─── merge commit (two parents) ───
treeHash = repo.writeTree()
makeMergeCommit(treeHash, ourHash, theirHash, author, email, "Merge branch 'feature'")
  └─ "tree ...\nparent main-tip...\nparent feat-tip...\nauthor ...\n\nMerge branch 'feature'"
store.write(commit) → "merged123..."
refs.writeBranch("main", "merged123...")
```

**Output:** `Merged 'feature' → merged123`

---

## `mygit reset`

### `--soft HEAD~1`

```
resolveTarget("HEAD~1", repo)
  └─ headCommit() → "e5d6a7..."
  └─ walkBack("e5d6a7...", 1) → parseCommit → parent = "f1a2b3..."
  └─ returns "f1a2b3..."

refs.writeBranch("main", "f1a2b3...")
  └─ ".mygit/refs/heads/main" → "f1a2b3...\n"

mode = "soft" → stop here
  index untouched
  disk untouched
  changes from e5d6a7 appear as staged (index still has their hashes)
```

**Output:** `HEAD is now at f1a2b3 (soft)`

---

### `--mixed HEAD~1` (default)

```
resolveTarget → "f1a2b3..."
refs.writeBranch("main", "f1a2b3...")

targetFiles = treeToEntries(f1a2b3.tree, "")
  └─ Map { "hello.txt"→"8ab686..." }   (old version)

index.load()
clear all entries from index
re-populate from targetFiles:
  index.stage("hello.txt", "8ab686...")
index.save()

disk untouched → hello.txt still has new content → shows as unstaged
```

**Output:** `HEAD is now at f1a2b3 (mixed — index reset, working tree untouched)`

---

### `--hard HEAD~2`

```
resolveTarget("HEAD~2") → walks back 2 parents → "c1b2a3..."

refs.writeBranch("main", "c1b2a3...")

targetFiles = treeToEntries(c1b2a3.tree, "")

─── reset index ───
clear + repopulate from targetFiles

─── restore disk ───
repo.restoreTree(c1b2a3.tree, repo.root)
  └─ writes every file from that commit back to disk

─── remove extra files ───
cleanDir(repo.root, "")
  walks disk, any file NOT in targetFiles → fs.unlinkSync(file)

status → clean
```

**Output:** `HEAD is now at c1b2a3 (hard — index and working tree reset)`

---

## `mygit cherry-pick <hash>`

Scenario: commit `538768f` on `main` fixed a bug in `app.txt`. We're on `feature` and want that fix.

```
targetHash = "538768f..."
ourHash    = refs.headCommit()  → "83f752f..."  (feature tip)

targetCommit = parseCommit(store.read("538768f..."))
  └─ { parent: "83f752f...", tree: "fix-tree...", message: "fix line B" }

baseFiles  = treeToEntries(parentOfTarget.tree, "")  → { "app.txt"→"old-hash" }
theirFiles = treeToEntries(targetCommit.tree,   "")  → { "app.txt"→"fix-hash" }
ourFiles   = treeToEntries(ourCommit.tree,      "")  → { "app.txt"→"our-hash" }

─── for "app.txt" ───
  baseH="old-hash"  ourH="our-hash"  theirH="fix-hash"
  baseH === theirH? no → this file was touched by the cherry-pick

  mergeText(old-content, our-content, fix-content)
    line 1: "line A"      → same on all three → take "line A"
    line 2: base="line B" ours="line B" theirs="line B FIXED"
            baseLine===oursLine → only theirs changed → take "line B FIXED"
    line 3: "line C"      → same → take "line C"
    hasConflict = false

  write merged content to disk
  stage "app.txt" → new hash

─── create commit ───
treeHash   = repo.writeTree()
commitHash = store.write(makeCommit(treeHash, ourHash, author, email, "fix line B"))
refs.writeBranch("feature", commitHash)
```

**Output:** `cherry-picked 538768f → bba7c7c  "fix line B"`

---

## `mygit stash save`

Scenario: `app.txt` modified on disk, `new-file.txt` untracked.

```
repo.index.load()
headHash  = refs.headCommit() → "83f752f..."
headFiles = treeToEntries(headCommit.tree, "")
  └─ Map { "app.txt"→"clean-hash" }

─── walkDir to find dirty files ───
walkDir(repo.root, ""):
  "app.txt":
    diskHash = hashObject(makeBlob(readFileSync("app.txt"))) → "dirty-hash"
    headHash_= headFiles.get("app.txt")                     → "clean-hash"
    "dirty-hash" !== "clean-hash" → dirty!
    store.write(makeBlob(readFileSync("app.txt")))           → "dirty-hash" stored
    dirty["app.txt"] = "dirty-hash"

  "new-file.txt":
    headFiles.get("new-file.txt") → undefined → dirty!
    store.write(...)              → "new-hash" stored
    dirty["new-file.txt"] = "new-hash"

─── save stash entry ───
entries = []
entries.unshift({ message: "WIP on feature", branch: "feature", files: { "app.txt":"dirty-hash", "new-file.txt":"new-hash" } })
fs.writeFileSync(".mygit/stash", JSON.stringify(entries))

─── restore HEAD state ───
repo.restoreTree(headCommit.tree, repo.root)
  └─ writes clean app.txt back to disk

fs.unlinkSync("new-file.txt")   ← was newly added, not in HEAD

reset index to headFiles
index.save()
```

**Disk after:**
```
.mygit/stash → [{ message, branch, files: { app.txt: "dirty-hash", new-file.txt: "new-hash" } }]
.mygit/objects/ → both "dirty-hash" and "new-hash" blobs stored
working tree → clean (app.txt restored, new-file.txt gone)
```

---

## `mygit stash pop`

```
entries = JSON.parse(fs.readFileSync(".mygit/stash"))
  └─ [{ message:"WIP on feature", files:{ "app.txt":"dirty-hash", "new-file.txt":"new-hash" } }]

top = entries[0]

repo.index.load()

─── restore each stashed file ───
"app.txt" → hash="dirty-hash"
  content = store.read("dirty-hash").data
  fs.writeFileSync("app.txt", content)       ← dirty version back on disk
  index.stage("app.txt", "dirty-hash")

"new-file.txt" → hash="new-hash"
  content = store.read("new-hash").data
  fs.writeFileSync("new-file.txt", content)  ← untracked file restored
  index.stage("new-file.txt", "new-hash")

index.save()

entries.shift()   ← remove top entry
fs.writeFileSync(".mygit/stash", JSON.stringify([]))
```

**Output:** `Applied stash[0]: WIP on feature`

---

---

# Backend API Dry Runs

**Setup assumed throughout:**
```
Postgres DB: mygit
repos/ folder on disk at: C:/Users/SAHOO/Desktop/PROJECTS/mygit/repos/
backend running on: http://localhost:4000
```

---

## `POST /api/auth/register`

**Request:**
```
POST http://localhost:4000/api/auth/register
Content-Type: application/json

{ "username": "achu", "email": "achu@gmail.com", "password": "secret123" }
```

**Call chain:**
```
app.use(express.json())
  └─ parses request body → req.body = { username, email, password }

router.post("/register", async (req, res))

─── Zod validation ───
registerSchema.safeParse(req.body)
  └─ username: "achu"        → z.string().min(3) → "achu".length = 4 ✓
  └─ email:    "achu@..."    → z.string().email() → valid format ✓
  └─ password: "secret123"   → z.string().min(6) → length = 9 ✓
  └─ returns { success: true, data: { username, email, password } }

─── Hash password ───
bcrypt.hash("secret123", 10)
  └─ runs 2^10 = 1024 hashing rounds
  └─ returns "$2b$10$xyz..."   (60-char string, never the same twice)

─── Save to DB ───
prisma.user.create({
  data: {
    username:     "achu",
    email:        "achu@gmail.com",
    passwordHash: "$2b$10$xyz..."
  }
})
  └─ INSERT INTO "User" (username, email, passwordHash) VALUES (...)
  └─ returns { id: 1, username: "achu", email: "achu@gmail.com", ... }

res.status(201).json({ id: 1, username: "achu" })
```

**DB after:**
```
User table:
┌────┬──────────┬────────────────────┬───────────────┐
│ id │ username │ email              │ passwordHash  │
├────┼──────────┼────────────────────┼───────────────┤
│  1 │ achu     │ achu@gmail.com     │ $2b$10$xyz... │
└────┴──────────┴────────────────────┴───────────────┘
```

**Response:** `201 { "id": 1, "username": "achu" }`

**Error cases:**
```
duplicate username/email → Prisma throws { code: "P2002" } → 409 { error: "username or email already exists" }
password < 6 chars       → Zod fails                       → 400 { error: { fieldErrors: { password: [...] } } }
```

---

## `POST /api/auth/login`

**Request:**
```
POST http://localhost:4000/api/auth/login
Content-Type: application/json

{ "username": "achu", "password": "secret123" }
```

**Call chain:**
```
loginSchema.safeParse(req.body)
  └─ username: "achu" ✓
  └─ password: "secret123" ✓

─── Find user ───
prisma.user.findUnique({ where: { username: "achu" } })
  └─ SELECT * FROM "User" WHERE username = 'achu'
  └─ returns { id: 1, username: "achu", passwordHash: "$2b$10$xyz..." }

─── Verify password ───
bcrypt.compare("secret123", "$2b$10$xyz...")
  └─ re-hashes "secret123" with the salt embedded in the hash
  └─ compares result → true ✓

─── Sign JWT ───
jwt.sign({ userId: 1 }, "dev-secret", { expiresIn: "7d" })
  └─ header:  { alg: "HS256", typ: "JWT" }   → base64
  └─ payload: { userId: 1, iat: 1234, exp: 1234+7days } → base64
  └─ signature: HMAC-SHA256(header.payload, "dev-secret") → base64
  └─ returns "eyJhbGciOiJIUzI1NiJ9.eyJ1c2VySWQiOjF9.abc123"

res.json({ token: "eyJhbG..." })
```

**Response:** `200 { "token": "eyJhbG..." }`

**Error cases:**
```
user not found           → bcrypt.compare skipped → 401 { error: "invalid credentials" }
wrong password           → bcrypt.compare → false → 401 { error: "invalid credentials" }
```

---

## `POST /api/repos` (create repo)

**Request:**
```
POST http://localhost:4000/api/repos
Authorization: Bearer eyJhbG...
Content-Type: application/json

{ "name": "myproject" }
```

**Call chain:**
```
─── authMiddleware runs first ───
header = req.headers.authorization → "Bearer eyJhbG..."
token  = header.slice(7)           → "eyJhbG..."

jwt.verify("eyJhbG...", "dev-secret")
  └─ decodes and verifies signature
  └─ returns { userId: 1, iat: ..., exp: ... }

req.user = { id: 1 }
next()   → passes to route handler

─── Route handler ───
req.body.name → "myproject"

prisma.user.findUnique({ where: { id: 1 } })
  └─ returns { id: 1, username: "achu", ... }

repoPath = path.join(REPOS_ROOT, "achu", "myproject")
         = "C:/.../mygit/repos/achu/myproject"

─── Save to DB ───
prisma.repository.create({
  data: { name: "myproject", ownerId: 1 }
})
  └─ INSERT INTO "Repository" (name, ownerId) VALUES ('myproject', 1)
  └─ returns { id: 1, name: "myproject", ownerId: 1, createdAt: ... }

─── Init on disk ───
fs.mkdirSync("repos/achu/myproject", { recursive: true })
Repository.init("repos/achu/myproject")
  └─ creates repos/achu/myproject/.mygit/
  └─ writes HEAD, config, objects/, refs/heads/

res.status(201).json({ id: 1, name: "myproject", ownerId: 1, ... })
```

**Disk after:**
```
repos/
└── achu/
    └── myproject/
        └── .mygit/
            ├── HEAD     → "ref: refs/heads/main\n"
            ├── config
            ├── objects/ (empty)
            └── refs/heads/ (empty)
```

**DB after:**
```
Repository table:
┌────┬───────────┬─────────┬─────────────────────┐
│ id │ name      │ ownerId │ createdAt            │
├────┼───────────┼─────────┼─────────────────────┤
│  1 │ myproject │ 1       │ 2026-07-21T...       │
└────┴───────────┴─────────┴─────────────────────┘
```

---

## `GET /api/repos` (list repos)

**Request:**
```
GET http://localhost:4000/api/repos
Authorization: Bearer eyJhbG...
```

**Call chain:**
```
authMiddleware → jwt.verify → req.user = { id: 1 } → next()

prisma.repository.findMany({ where: { ownerId: 1 } })
  └─ SELECT * FROM "Repository" WHERE "ownerId" = 1
  └─ returns [{ id: 1, name: "myproject", ownerId: 1, createdAt: ... }]

res.json([...])
```

**Response:**
```json
[{ "id": 1, "name": "myproject", "ownerId": 1, "createdAt": "..." }]
```

---

## `GET /api/repos/:owner/:name/root`

**Scenario:** `mygit push` was run after 2 commits. Server repo has objects on disk.

**Request:**
```
GET http://localhost:4000/api/repos/achu/myproject/root
```

**Call chain:**
```
req.params → { owner: "achu", name: "myproject" }

repoPath = path.join(REPOS_ROOT, "achu", "myproject")
         = "repos/achu/myproject"

fs.existsSync("repos/achu/myproject") → true

repo = new Repository("repos/achu/myproject")

repo.refs.headCommit()
  └─ reads "repos/achu/myproject/.mygit/HEAD"
       → "ref: refs/heads/main\n"
  └─ reads "repos/achu/myproject/.mygit/refs/heads/main"
       → "e5d6a7...\n"
  └─ returns "e5d6a7..."

commit = parseCommit(repo.store.read("e5d6a7..."))
  └─ store.read("e5d6a7...")
       → path = "repos/achu/myproject/.mygit/objects/e5/d6a7..."
       → fs.readFileSync → compressed Buffer
       → decompress → "commit 123\0tree c2f3e4...\nauthor...\n\nupdate hello\n"
  └─ parseCommit → { tree: "c2f3e4...", parent: "f1a2b3...", author: "...", message: "update hello" }

res.json({ commitHash: "e5d6a7...", tree: "c2f3e4..." })
```

**Response:**
```json
{ "commitHash": "e5d6a7...", "tree": "c2f3e4..." }
```

---

## `GET /api/repos/:owner/:name/tree/:hash`

**Request:**
```
GET http://localhost:4000/api/repos/achu/myproject/tree/c2f3e4...
```

**Call chain:**
```
req.params → { owner: "achu", name: "myproject", hash: "c2f3e4..." }

repo = new Repository("repos/achu/myproject")

repo.store.read("c2f3e4...")
  └─ path = ".mygit/objects/c2/f3e4..."
  └─ decompress → "tree 89\0100644 README.md\0<20bytes>100644 hello.txt\0<20bytes>040000 src\0<20bytes>"

parseTree(obj)
  └─ strips "tree 89\0" header
  └─ reads entries in binary loop:
       entry 1: mode="100644" name="README.md" hash="d4e5f6..." (hex of 20 bytes)
       entry 2: mode="100644" name="hello.txt" hash="9bc4d5..."
       entry 3: mode="040000" name="src"       hash="a7f3c2..."
  └─ returns [
       { mode: "100644", name: "README.md", hash: "d4e5f6..." },
       { mode: "100644", name: "hello.txt", hash: "9bc4d5..." },
       { mode: "040000", name: "src",       hash: "a7f3c2..." }
     ]

res.json(entries)
```

**Response:**
```json
[
  { "mode": "100644", "name": "README.md", "hash": "d4e5f6..." },
  { "mode": "100644", "name": "hello.txt", "hash": "9bc4d5..." },
  { "mode": "040000", "name": "src",       "hash": "a7f3c2..." }
]
```

`mode: "040000"` → directory (clicking this hash will show src/'s contents)
`mode: "100644"` → regular file (clicking this hash hits `/blob/:hash`)

---

## `GET /api/repos/:owner/:name/blob/:hash`

**Request:**
```
GET http://localhost:4000/api/repos/achu/myproject/blob/9bc4d5...
```

**Call chain:**
```
repo = new Repository("repos/achu/myproject")

repo.store.read("9bc4d5...")
  └─ decompress → "blob 13\0Hello World!\n"
  └─ returns { type: "blob", data: Buffer("blob 13\0Hello World!\n") }

res.setHeader("Content-Type", "text/plain")
res.send(blob.data)
  └─ sends raw Buffer as response body
```

**Response:** (plain text)
```
blob 13Hello World!
```

> Note: the header `blob 13\0` is included in `.data` — the frontend will need to strip it to show clean file content. A future improvement is to strip the header in the route before sending.

---

## `GET /api/repos/:owner/:name/commits`

**Request:**
```
GET http://localhost:4000/api/repos/achu/myproject/commits
```

**Call chain:**
```
repo = new Repository("repos/achu/myproject")

repo.getLog()
  └─ hash = repo.refs.headCommit() → "e5d6a7..."

  iteration 1: hash = "e5d6a7..."
    obj    = store.read("e5d6a7...")
    commit = parseCommit(obj)
      └─ { tree: "c2f3e4...", parent: "f1a2b3...", author: "mygit user...", message: "update hello" }
    log.push({ hash: "e5d6a7...", author: "mygit user...", message: "update hello", parentHash: "f1a2b3..." })
    hash = "f1a2b3..."

  iteration 2: hash = "f1a2b3..."
    commit = parseCommit → { tree: "b9e4d1...", parent: undefined, message: "initial commit" }
    log.push({ hash: "f1a2b3...", ..., message: "initial commit", parentHash: undefined })
    hash = undefined → loop ends

  returns [
    { hash: "e5d6a7...", author: "mygit user...", message: "update hello",    parentHash: "f1a2b3..." },
    { hash: "f1a2b3...", author: "mygit user...", message: "initial commit",  parentHash: undefined   }
  ]

res.json(log)
```

**Response:**
```json
[
  { "hash": "e5d6a7...", "author": "mygit user <user@mygit.dev>", "message": "update hello",   "parentHash": "f1a2b3..." },
  { "hash": "f1a2b3...", "author": "mygit user <user@mygit.dev>", "message": "initial commit", "parentHash": null }
]
```

Most recent commit first — newest at top.

---

## `GET /api/repos/:owner/:name/commits/:hash`

**Request:**
```
GET http://localhost:4000/api/repos/achu/myproject/commits/e5d6a7...
```

**Call chain:**
```
repo = new Repository("repos/achu/myproject")

repo.store.read("e5d6a7...")
  └─ reads + decompresses commit object

parseCommit(obj)
  └─ { tree: "c2f3e4...", parent: "f1a2b3...", author: "mygit user...", message: "update hello" }

res.json({ hash: "e5d6a7...", tree: "c2f3e4...", parent: "f1a2b3...", author: "...", message: "update hello" })
```

**Response:**
```json
{
  "hash":    "e5d6a7...",
  "tree":    "c2f3e4...",
  "parent":  "f1a2b3...",
  "author":  "mygit user <user@mygit.dev>",
  "message": "update hello"
}
```

---

## Full Frontend Read Flow (how the UI will use these)

```
User opens repo page for achu/myproject

1. GET /root             → { commitHash: "e5d6a7...", tree: "c2f3e4..." }
2. GET /tree/c2f3e4...   → [ README.md, hello.txt, src/ ]
3. user clicks src/
   GET /tree/a7f3c2...   → [ main.ts, utils.ts ]
4. user clicks main.ts
   GET /blob/3fa1b2...   → "console.log('hi')\n"
5. user clicks Commits tab
   GET /commits          → [ "update hello", "initial commit" ]
6. user clicks a commit
   GET /commits/e5d6a7.. → { tree, parent, author, message }
```

Each step uses the hash from the previous step's response — the whole read path is hash-linked, no paths or filenames needed after the initial `/root` call.

---

## Auth middleware error flow

```
Request without token:
  header = undefined
  → res.status(401).json({ error: "missing token" })
  → route handler never runs

Request with expired token:
  jwt.verify throws TokenExpiredError
  → catch block
  → res.status(401).json({ error: "invalid token" })

Request with tampered token:
  jwt.verify throws JsonWebTokenError (signature mismatch)
  → catch block
  → res.status(401).json({ error: "invalid token" })

Request with valid token:
  jwt.verify → { userId: 1, iat: ..., exp: ... }
  req.user = { id: 1 }
  next() → route handler runs
```