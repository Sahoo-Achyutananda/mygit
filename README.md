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
| `mygit stash` | Save and restore dirty working tree state |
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

## What's not implemented

- Packfiles and delta compression (binary pack format)
- Rebase
- Worktrees
- Hooks
