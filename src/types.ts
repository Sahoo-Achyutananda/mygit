export interface GitObjectPayload {
    hash: string;
    type: "blob" | "tree" | "commit";
    data: string;  // base64 encoded
}

export interface PushRequest {
    ref: string;
    old: string;
    new: string;
    objects: GitObjectPayload[];
}

export interface PushResponse {
    ok: boolean;
    error?: string;
}

export interface PullRequest {
    ref: string;
    have: string[];
}

export interface PullResponse {
    objects: GitObjectPayload[];
}
