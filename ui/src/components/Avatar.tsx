const SIZES = {
  sm: "h-5 w-5 text-[10px]",
  md: "h-6 w-6 text-xs",
  lg: "h-8 w-8 text-sm",
} as const;

interface AvatarProps {
  name: string;
  size?: keyof typeof SIZES;
  className?: string;
}

export function Avatar({ name, size = "md", className = "" }: AvatarProps) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-accent-bg)] font-semibold text-[var(--color-accent)] ${SIZES[size]} ${className}`}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
}
