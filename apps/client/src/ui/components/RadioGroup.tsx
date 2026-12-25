import * as Radix from "@radix-ui/react-radio-group";
import { Check } from "lucide-react";
import { useId, type ReactNode } from "react";

interface RadioGroupProps {
  /** Visible group label, also its accessible name. */
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  /** Layout classes for the items (flex or grid). */
  className?: string;
  children: ReactNode;
}

/** A labelled radio group: one tab stop, arrow keys move the choice. */
export function RadioGroup({
  label,
  value,
  onValueChange,
  disabled,
  className = "flex gap-2",
  children,
}: RadioGroupProps) {
  const labelId = useId();
  return (
    <div className="flex flex-col gap-1">
      <span id={labelId} className="font-semibold">
        {label}
      </span>
      <Radix.Root
        aria-labelledby={labelId}
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        className={className}
      >
        {children}
      </Radix.Root>
    </div>
  );
}

interface RadioCardProps {
  value: string;
  label: string;
  /** A small picture. Decorative: the text label names the choice. */
  icon?: ReactNode;
  disabled?: boolean;
  /** A second line, such as why the card is disabled. Part of the card's accessible name. */
  note?: string;
}

/** A text card in a radio group. The selected card shows a check mark and a stronger border. */
export function RadioCard({ value, label, icon, disabled, note }: RadioCardProps) {
  return (
    <Radix.Item
      value={value}
      disabled={disabled}
      className="bg-bg-surface-muted border-border-default text-text-primary focus-visible:outline-border-focus data-[state=checked]:border-text-primary relative flex min-h-11 flex-1 cursor-pointer flex-col items-center justify-end gap-1 rounded-xl border px-2 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 data-[state=checked]:border-2"
    >
      {icon}
      <span className="text-sm font-semibold">{label}</span>
      {note && <span className="text-text-muted text-center text-xs">{note}</span>}
      <Radix.Indicator className="bg-text-primary text-text-inverse absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full">
        <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
      </Radix.Indicator>
    </Radix.Item>
  );
}
