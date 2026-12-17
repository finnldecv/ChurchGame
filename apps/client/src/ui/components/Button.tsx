import type { ComponentProps } from "react";

interface ButtonProps extends ComponentProps<"button"> {
  variant?: "primary" | "secondary";
}

const VARIANTS = {
  primary:
    "bg-accent-primary hover:bg-accent-primary-hover text-text-primary rounded-full font-semibold",
  secondary:
    "bg-bg-surface-muted hover:bg-border-default text-text-primary border-border-default rounded-xl border",
} as const;

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`focus-visible:outline-border-focus min-h-11 min-w-11 cursor-pointer px-5 transition-colors duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      {...rest}
    />
  );
}
