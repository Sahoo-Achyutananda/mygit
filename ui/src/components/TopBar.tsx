import { MarkIcon, SunIcon, MoonIcon, ArrowDownIcon, ArrowUpIcon, SpinnerIcon } from "./icons";
import { BranchDropdown } from "./BranchDropdown";
import { useTheme } from "../lib/useTheme";

interface TopBarProps {
  current: string | null;
  branches: string[];
  onSelectBranch: (branch: string) => void;
  onPull: () => void;
  onPush: () => void;
  pulling: boolean;
  pushing: boolean;
}

export function TopBar({
  current,
  branches,
  onSelectBranch,
  onPull,
  onPush,
  pulling,
  pushing,
}: TopBarProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-10 border-b border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="mx-auto flex w-[78%] min-w-[320px] items-center justify-between gap-4 py-3">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-[var(--color-text)]">
            <MarkIcon />
            <span className="text-lg font-semibold">mygit</span>
          </div>
          <BranchDropdown current={current} branches={branches} onSelect={onSelectBranch} />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onPull}
            disabled={pulling}
            className="flex items-center gap-1.5 rounded-md border border-[var(--color-border)] px-3 py-1.5 text-sm font-medium text-[var(--color-text)] hover:bg-[var(--color-accent-bg)] disabled:opacity-50"
          >
            {pulling ? <SpinnerIcon /> : <ArrowDownIcon />}
            Pull
          </button>
          <button
            onClick={onPush}
            disabled={pushing}
            className="flex items-center gap-1.5 rounded-md bg-[var(--color-accent)] px-3 py-1.5 text-sm font-medium text-white hover:bg-[var(--color-accent-hover)] disabled:opacity-50"
          >
            {pushing ? <SpinnerIcon /> : <ArrowUpIcon />}
            Push
          </button>
          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="rounded-md border border-[var(--color-border)] p-1.5 text-[var(--color-text-muted)] hover:text-[var(--color-accent)]"
          >
            {theme === "dark" ? <SunIcon /> : <MoonIcon />}
          </button>
        </div>
      </div>
    </header>
  );
}
