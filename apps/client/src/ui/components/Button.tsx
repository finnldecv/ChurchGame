import { useState, type ComponentProps } from "react";

interface ButtonProps extends ComponentProps<"button"> {
  variant?: "primary" | "secondary";
}

const VARIANTS = {
  primary:
    "bg-accent-primary hover:bg-accent-primary-hover text-text-primary rounded-full font-semibold",
  secondary:
    "bg-bg-surface-muted hover:bg-border-default text-text-primary border-border-default rounded-xl border",
} as const;

/**
 * A browser drops focus to the page body when the focused button gets `disabled`. So a button
 * that is disabled while it has focus keeps the focus: it uses `aria-disabled` and ignores
 * clicks, and becomes plainly `disabled` once focus leaves. A window or tab switch blurs the
 * button but leaves it the active element, so it keeps the focus then too.
 */
export function Button({
  variant = "primary",
  className = "",
  type = "button",
  disabled,
  onClick,
  onFocus,
  onBlur,
  ...rest
}: ButtonProps) {
  const [focused, setFocused] = useState(false);
  const held = disabled && focused;
  return (
    <button
      type={type}
      className={`focus-visible:outline-border-focus min-h-11 min-w-11 cursor-pointer px-5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-not-allowed aria-disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      disabled={disabled && !focused}
      aria-disabled={held || undefined}
      onClick={(event) => {
        // preventDefault also stops a submit button from submitting its form.
        if (held) event.preventDefault();
        else onClick?.(event);
      }}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        if (document.activeElement !== event.currentTarget) setFocused(false);
        onBlur?.(event);
      }}
      {...rest}
    />
  );
}
