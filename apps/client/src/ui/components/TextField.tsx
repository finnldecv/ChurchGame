import { useId, type ComponentProps } from "react";

interface TextFieldProps extends Omit<ComponentProps<"input">, "id"> {
  label: string;
  /** Always-visible hint under the field (for example the allowed length). */
  help?: string;
  /** Validation message. Replaces nothing: shown below the hint. */
  error?: string;
}

export function TextField({ label, help, error, className = "", ...rest }: TextFieldProps) {
  const id = useId();
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  const describedBy = [help ? helpId : null, error ? errorId : null].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {/* text-base (16px) keeps iOS from zooming into the field. */}
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={`bg-bg-surface-muted text-text-primary placeholder:text-text-muted focus-visible:outline-border-focus min-h-11 rounded-xl border px-4 text-base transition-colors duration-200 ease-out focus-visible:outline-2 ${
          error ? "border-state-error" : "border-border-default"
        } ${className}`}
        {...rest}
      />
      {help && (
        <p id={helpId} className="text-text-muted text-sm">
          {help}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-state-error text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
