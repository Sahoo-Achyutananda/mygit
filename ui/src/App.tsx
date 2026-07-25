import { useCallback, useEffect, useState } from "react";
import * as api from "./lib/api";
import type { BranchesResponse, GraphResponse, StatusResponse } from "./lib/types";
import { TopBar } from "./components/TopBar";
import { ChangesPanel } from "./components/ChangesPanel";
import { CommitComposer } from "./components/CommitComposer";
import { CommitGraph } from "./components/CommitGraph";
import { Loading } from "./components/Loading";
import { ErrorState } from "./components/ErrorState";
import { Toast, type ToastData } from "./components/Toast";
import { CommitIcon } from "./components/icons";

let toastId = 0;

function App() {
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [branchesData, setBranchesData] = useState<BranchesResponse | null>(null);
  const [graph, setGraph] = useState<GraphResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [toasts, setToasts] = useState<ToastData[]>([]);

  const pushToast = useCallback((message: string, variant: ToastData["variant"]) => {
    const id = ++toastId;
    setToasts((t) => [...t, { id, message, variant }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3000);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [s, b, g] = await Promise.all([api.getStatus(), api.getBranches(), api.getGraph()]);
      setStatus(s);
      setBranchesData(b);
      setGraph(g);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load repository state");
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function handleMoveFile(path: string, from: "staged" | "unstaged") {
    try {
      if (from === "unstaged") await api.stageFile(path);
      else await api.unstageFile(path);
      await refresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Failed to update file", "error");
    }
  }

  async function handleCommit(message: string) {
    setCommitting(true);
    try {
      await api.commit(message);
      pushToast("Committed", "success");
      await refresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Commit failed", "error");
    } finally {
      setCommitting(false);
    }
  }

  async function handlePull() {
    setPulling(true);
    try {
      await api.pull();
      pushToast("Pulled latest changes", "success");
      await refresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Pull failed", "error");
    } finally {
      setPulling(false);
    }
  }

  async function handlePush() {
    setPushing(true);
    try {
      await api.push();
      pushToast("Pushed to remote", "success");
      await refresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Push failed", "error");
    } finally {
      setPushing(false);
    }
  }

  async function handleSelectBranch(branch: string) {
    try {
      await api.checkoutBranch(branch);
      pushToast(`Switched to ${branch}`, "success");
      await refresh();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Checkout failed", "error");
    }
  }

  const loading = !status && !branchesData && !graph && !error;

  return (
    <div className="min-h-screen">
      <TopBar
        current={branchesData?.current ?? status?.branch ?? null}
        branches={branchesData?.branches ?? []}
        onSelectBranch={handleSelectBranch}
        onPull={handlePull}
        onPush={handlePush}
        pulling={pulling}
        pushing={pushing}
      />

      <div className="mx-auto w-[78%] min-w-[320px] py-6">
        {error && (
          <div className="mb-4">
            <ErrorState message={error} />
          </div>
        )}

        {loading && <Loading rows={4} />}

        {status && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <ChangesPanel
              title="Staged Changes"
              zone="staged"
              files={status.staged}
              emptyLabel="No files staged. Drag files here or use the arrow."
              onMoveFile={handleMoveFile}
              footer={
                <CommitComposer
                  branch={branchesData?.current ?? status.branch}
                  stagedCount={status.staged.length}
                  committing={committing}
                  onCommit={handleCommit}
                />
              }
            />
            <ChangesPanel
              title="Unstaged Changes"
              zone="unstaged"
              files={status.unstaged}
              emptyLabel="Nothing to stage — working tree is clean."
              onMoveFile={handleMoveFile}
            />
          </div>
        )}

        <div className="mt-6 overflow-hidden rounded-md border border-[var(--color-border)] bg-[var(--color-surface)]">
          <div className="flex items-center gap-2 border-b border-[var(--color-border)] bg-[var(--color-accent-bg)] px-4 py-2.5">
            <CommitIcon />
            <span className="text-sm font-semibold text-[var(--color-text)]">History</span>
          </div>
          {graph ? <CommitGraph graph={graph} /> : <div className="p-4"><Loading rows={3} /></div>}
        </div>
      </div>

      <div className="pointer-events-none fixed bottom-4 right-4 flex flex-col gap-2">
        {toasts.map((t) => (
          <Toast key={t.id} toast={t} />
        ))}
      </div>
    </div>
  );
}

export default App;
