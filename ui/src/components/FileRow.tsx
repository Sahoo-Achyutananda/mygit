import type { DragEvent } from "react";
import type { FileEntry } from "../lib/types";
import { ArrowDownIcon, ArrowUpIcon, GripIcon } from "./icons";

const CHANGE_LABEL: Record<FileEntry["change"], string> = {
  added: "A",
  modified: "M",
  deleted: "D",
};

const CHANGE_COLOR: Record<FileEntry["change"], string> = {
  added: "var(--color-added)",
  modified: "var(--color-modified)",
  deleted: "var(--color-deleted)",
};

interface FileRowProps {
  file: FileEntry;
  zone: "staged" | "unstaged";
  onDragStart: (e: DragEvent<HTMLDivElement>, file: FileEntry, zone: "staged" | "unstaged") => void;
  onMove: (file: FileEntry) => void;
}

export function FileRow({ file, zone, onDragStart, onMove }: FileRowProps) {
  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, file, zone)}
      className="group flex cursor-grab items-center gap-2 border-b border-[var(--color-border)] px-3 py-2 last:border-0 hover:bg-[var(--color-accent-bg)] active:cursor-grabbing"
    >
      <span className="text-[var(--color-text-muted)] opacity-0 group-hover:opacity-100">
        <GripIcon />
      </span>
      <span
        className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-[10px] font-bold text-white"
        style={{ background: CHANGE_COLOR[file.change] }}
        title={file.change}
      >
        {CHANGE_LABEL[file.change]}
      </span>
      <span className="min-w-0 flex-1 truncate font-mono text-sm text-[var(--color-text)]">
        {file.path}
      </span>
      <button
        onClick={() => onMove(file)}
        title={zone === "unstaged" ? "Stage file" : "Unstage file"}
        className="shrink-0 rounded p-1 text-[var(--color-text-muted)] opacity-0 hover:bg-[var(--color-border)] hover:text-[var(--color-accent)] group-hover:opacity-100"
      >
        {zone === "unstaged" ? <ArrowUpIcon /> : <ArrowDownIcon />}
      </button>
    </div>
  );
}
