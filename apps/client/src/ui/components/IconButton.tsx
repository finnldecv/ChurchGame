import type { ComponentProps, ReactNode } from "react";

interface IconButtonProps extends Omit<ComponentProps<"button">, "children"> {
  /** Required: the accessible name, also shown as the tooltip. */
  label: string;
  children: ReactNode;
}

export function IconButton({ label, children, className = "", ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`bg-bg-hud text-text-inverse hover:bg-accent-primary hover:text-text-primary focus-visible:outline-border-focus flex h-11 w-11 min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full transition-colors duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
