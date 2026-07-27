import { useState, type DragEvent, type ReactNode } from "react";
import type { FileEntry } from "../lib/types";
import { FileRow } from "./FileRow";

interface DragPayload {
  path: string;
  from: "staged" | "unstaged";
}

interface ChangesPanelProps {
  title: string;
  zone: "staged" | "unstaged";
  files: FileEntry[];
  emptyLabel: string;
  onMoveFile: (path: string, from: "staged" | "unstaged") => void;
  footer?: ReactNode;
}

export function ChangesPanel({
  title,
  zone,
  files,
  emptyLabel,
  onMoveFile,
  footer,
}: ChangesPanelProps) {
  const [dragOver, setDragOver] = useState(false);

  function handleDragStart(e: DragEvent<HTMLDivElement>, file: FileEntry, from: "staged" | "unstaged") {
    e.dataTransfer.setData("application/json", JSON.stringify({ path: file.path, from }));
    e.dataTransfer.effectAllowed = "move";
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOver(true);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    const raw = e.dataTransfer.getData("application/json");
    if (!raw) return;
    const payload = JSON.parse(raw) as DragPayload;
    if (payload.from === zone) return;
    onMoveFile(payload.path, payload.from);
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden rounded-md border border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-accent-bg)] px-3 py-2">
        <span className="text-sm font-semibold text-[var(--color-text)]">{title}</span>
        <span className="rounded-full bg-[var(--color-border)] px-2 py-0.5 text-xs font-medium text-[var(--color-text-muted)]">
          {files.length}
        </span>
      </div>
      <div
        onDragOver={handleDragOver}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`min-h-[140px] flex-1 overflow-y-auto transition-colors ${
          dragOver ? "bg-[var(--color-accent-bg)]" : ""
        }`}
      >
        {files.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-[var(--color-text-muted)]">
            {emptyLabel}
          </p>
        )}
        {files.map((file) => (
          <FileRow
            key={file.path}
            file={file}
            zone={zone}
            onDragStart={handleDragStart}
            onMove={(f) => onMoveFile(f.path, zone)}
          />
        ))}
      </div>
      {footer}
    </div>
  );
}
