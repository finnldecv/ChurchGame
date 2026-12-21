import type { RefObject } from "react";
import {
  GRAPHICS_PRESETS,
  GRAPHICS_PRESET_LABELS,
  parsePreset,
} from "../../settings/graphicsPresets";
import { useSettingsStore } from "../../stores/settingsStore";
import { Modal } from "../components/Modal";
import { Tabs } from "../components/Tabs";
import { AudioTab } from "./AudioTab";
import { ControlsTab } from "./ControlsTab";
import { SafetyTab } from "./SafetyTab";

function GraphicsTab() {
  const preset = useSettingsStore((state) => state.preset);
  const isAutoDetected = useSettingsStore((state) => state.isAutoDetected);
  const setPreset = useSettingsStore((state) => state.setPreset);

  return (
    <div role="radiogroup" aria-label="Graphics quality" className="flex flex-col gap-2">
      {GRAPHICS_PRESETS.map((id) => {
        const { name, description } = GRAPHICS_PRESET_LABELS[id];
        const selected = id === preset;
        return (
          <label
            key={id}
            className={`focus-within:outline-border-focus flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors focus-within:outline-2 ${
              selected
                ? "border-accent-primary bg-bg-surface-muted"
                : "border-border-default hover:bg-bg-surface-muted"
            }`}
          >
            <input
              type="radio"
              name="graphics-preset"
              value={id}
              checked={selected}
              onChange={(event) => {
                const next = parsePreset(event.target.value);
                if (next) setPreset(next);
              }}
              className="accent-accent-primary mt-1 h-4 w-4"
            />
            <span>
              <span className="block font-semibold">{name}</span>
              <span className="text-text-muted block text-sm">{description}</span>
            </span>
          </label>
        );
      })}
      {isAutoDetected && (
        <p className="text-text-muted mt-1 text-sm">
          Auto-detected for this device. Pick one to keep your choice.
        </p>
      )}
    </div>
  );
}

interface SettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
}

export function SettingsModal({ open, onOpenChange, returnFocusRef }: SettingsModalProps) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      returnFocusRef={returnFocusRef}
      title="Settings"
      description="Change how the game looks, sounds and performs on your device, and manage players you muted or blocked."
    >
      <Tabs
        items={[
          { id: "graphics", label: "Graphics", content: <GraphicsTab /> },
          { id: "audio", label: "Audio", content: <AudioTab /> },
          { id: "controls", label: "Controls", content: <ControlsTab /> },
          { id: "safety", label: "Safety", content: <SafetyTab /> },
        ]}
      />
    </Modal>
  );
}
