export type ChangeType = "added" | "modified" | "deleted";

export interface FileEntry {
  path: string;
  change: ChangeType;
}

export interface StatusResponse {
  branch: string | null;
  unstaged: FileEntry[];
  staged: FileEntry[];
}

export interface LogEntry {
  hash: string;
  shortHash: string;
  author: string;
  message: string;
  timestamp: number;
}

export interface LogResponse {
  commits: LogEntry[];
}

export interface BranchesResponse {
  current: string | null;
  branches: string[];
}

export interface GraphCommit {
  hash: string;
  shortHash: string;
  message: string;
  author: string;
  timestamp: number;
  parents: string[];
}

export interface GraphRef {
  name: string;
  hash: string;
  isCurrent: boolean;
}

export interface GraphResponse {
  commits: GraphCommit[];
  refs: GraphRef[];
}
