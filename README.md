# mygit

A Git-like version control system built from scratch in TypeScript. A personal summer project (2026) to deeply understand how Git works internally.

---

## What's implemented

### Core internals
- **Content-addressed object store** — blobs, trees, and commits stored by SHA1 hash, mirroring Git's `.git/objects/` layout
- **Index (staging area)** — tracks staged files between working tree and commits
- **Commit DAG** — commits linked by parent pointers, forming a directed acyclic graph

### Commands
| Command | Description |
|---|---|
| `mygit init` | Initialise a new repository |
| `mygit add <file>` | Stage a file (skips unchanged files) |
| `mygit commit -m <msg>` | Create a commit from the index |
| `mygit log` | Walk and display commit history |
| `mygit status` | Show staged, unstaged, and untracked files |
| `mygit diff` | Unified diff — working tree vs index, or between commits |
| `mygit branch` | List, create, or delete branches |
| `mygit checkout` | Switch branches or restore files |
| `mygit merge <branch>` | Fast-forward or 3-way merge with conflict markers |
| `mygit reset` | Soft / mixed / hard reset, supports `HEAD~N` syntax |
| `mygit cherry-pick <hash>` | Apply a single commit onto the current branch |
| `mygit push / pull / clone` | Network operations over HTTP via a custom backend |
| `mygit config` | Set username and email |
| `mygit login` | Authenticate with the backend |

### Algorithms
- **Myers diff** — used for `mygit diff` and inside 3-way merge
- **3-way merge** — compares base, ours, and theirs line by line; emits conflict markers on divergence
- **LCA via BFS** — finds the lowest common ancestor commit to determine the merge base
- **Delta detection** — `mygit add .` hashes files and skips re-staging unchanged content

### Network layer
A Node/Express backend handles authentication, remote repositories, object transfer (push/pull), and branch refs. `mygit clone` bootstraps a full local repo from the remote.

> The backend exists to demonstrate and understand *how* push, pull, and clone work conceptually — not as a production remote. It transfers objects over plain HTTP/JSON rather than Git's wire protocol. Real Git uses packfiles and delta compression for efficient transfer; those are planned but not yet implemented.

---

## Project structure

```
src/
  commands/      # one file per command
  objects.ts     # blob / tree / commit serialisation
  merge.ts       # mergeText, findLCA, makeMergeCommit
  repo.ts        # Repository class — ties store, index, refs together
  store.ts       # ObjectStore — read/write by SHA1
  index.ts       # Index (staging area)
  refs.ts        # Branch and HEAD management
backend/         # Express API for push/pull/clone/auth
test/            # Manual test scripts
dry-run.md       # Call-chain traces for every command
```

---

## Why

Most "build your own git" tutorials stop at `commit` and `log`. This project goes further — merge, reset, cherry-pick, and network transfer — to reach the point where the interesting algorithmic and data-structure decisions live.

---

## Running locally

The CLI works offline with no setup. The backend is only needed for `push`, `pull`, and `clone`.

### CLI only

```bash
npm install
npm run build      # compiles TypeScript → dist/
npm link           # registers "mygit" as a global command
```

After `npm link`, use it from any folder:
```bash
mygit init
mygit add .
mygit commit -m "first commit"
```

No `npm link`? Use the run script instead:
```bash
npm run run -- init
npm run run -- add .
npm run run -- commit -m "first commit"
```

---

### Backend (push / pull / clone)

The backend needs a **PostgreSQL database** and a **JWT secret**.

**1. Create `backend/.env`**

```env
DATABASE_URL=postgresql://<user>:<password>@localhost:5432/<dbname>
JWT_SECRET=any-random-string-you-choose
```

Replace `<user>`, `<password>`, and `<dbname>` with your Postgres credentials.

**2. Install dependencies and run migrations**

```bash
npm install
npx prisma migrate deploy --schema=backend/prisma/schema.prisma
```

**3. Start the backend**

```bash
npx tsx backend/index.ts
# → backend running on http://localhost:4000
```

**4. Configure mygit to point at your local backend**

```bash
node dist/main.js config --backend http://localhost:4000
node dist/main.js login     # creates an account / logs in
```

Now `mygit push`, `mygit pull`, and `mygit clone` will use your local backend.

---

## What's not implemented

- Packfiles and delta compression (binary pack format) — planned
- Git wire protocol for push/pull (currently uses plain HTTP/JSON) — planned
- Rebase
- Worktrees
- Hooks
