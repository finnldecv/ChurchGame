import * as RadioGroup from "@radix-ui/react-radio-group";
import { Check } from "lucide-react";

interface SwatchProps {
  value: string;
  /** The color's name: the accessible name, since a color alone says nothing to a screen reader. */
  label: string;
  /** `#RRGGBB` from the shared palette (game data, not a UI token). */
  hex: string;
  disabled?: boolean;
}

/**
 * One choice in a color radio group (use inside `<RadioGroup.Root>`). A 44 px round target.
 * The selected one shows a check mark, so the choice never depends on color alone.
 */
export function Swatch({ value, label, hex, disabled }: SwatchProps) {
  return (
    <RadioGroup.Item
      value={value}
      aria-label={label}
      title={label}
      disabled={disabled}
      style={{ backgroundColor: hex }}
      className="border-border-default focus-visible:outline-border-focus data-[state=checked]:ring-text-primary flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border transition-shadow duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 data-[state=checked]:ring-2 data-[state=checked]:ring-offset-2"
    >
      <RadioGroup.Indicator className="bg-bg-surface text-text-primary flex h-5 w-5 items-center justify-center rounded-full">
        <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
      </RadioGroup.Indicator>
    </RadioGroup.Item>
  );
}
