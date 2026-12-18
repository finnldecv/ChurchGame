import * as Slider from "@radix-ui/react-slider";
import { useId } from "react";
import { playAudioSample } from "../../game/audio/activeEngine";
import type { AudioGroup } from "../../settings/audioSettings";
import { useAudioStore } from "../../stores/audioStore";

interface VolumeSliderProps {
  label: string;
  value: number;
  /** The group heard after release. Master plays an effects sample. */
  sample: AudioGroup;
  disabled: boolean;
  onChange: (value: number) => void;
}

function VolumeSlider({ label, value, sample, disabled, onChange }: VolumeSliderProps) {
  const id = useId();
  const percent = Math.round(value * 100);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <label id={id} className="font-semibold">
          {label}
        </label>
        <span className="text-text-muted text-sm tabular-nums" aria-hidden="true">
          {percent}%
        </span>
      </div>
      <Slider.Root
        className="relative flex h-11 w-full touch-none items-center select-none data-[disabled]:opacity-50"
        min={0}
        max={100}
        step={5}
        value={[percent]}
        disabled={disabled}
        onValueChange={([next]) => onChange((next ?? 0) / 100)}
        onValueCommit={() => playAudioSample(sample)}
      >
        <Slider.Track className="bg-border-default relative h-2 grow rounded-full">
          <Slider.Range className="bg-accent-primary absolute h-full rounded-full" />
        </Slider.Track>
        <Slider.Thumb
          aria-labelledby={id}
          aria-valuetext={`${percent} percent`}
          className="border-accent-primary bg-bg-surface focus-visible:outline-border-focus block h-6 w-6 rounded-full border-2 shadow focus-visible:outline-2"
        />
      </Slider.Root>
    </div>
  );
}

/** Master, music and effects volume, and "Mute all". Nothing in the game relies on sound. */
export function AudioTab() {
  const master = useAudioStore((state) => state.master);
  const music = useAudioStore((state) => state.music);
  const effects = useAudioStore((state) => state.effects);
  const muted = useAudioStore((state) => state.muted);
  const setMaster = useAudioStore((state) => state.setMaster);
  const setMusic = useAudioStore((state) => state.setMusic);
  const setEffects = useAudioStore((state) => state.setEffects);
  const setMuted = useAudioStore((state) => state.setMuted);

  return (
    <div className="flex flex-col gap-3">
      <label className="focus-within:outline-border-focus border-border-default flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border p-3 focus-within:outline-2">
        <input
          type="checkbox"
          checked={muted}
          onChange={(event) => setMuted(event.target.checked)}
          className="accent-accent-primary h-4 w-4"
        />
        <span className="font-semibold">Mute all</span>
      </label>
      <VolumeSlider
        label="Master"
        value={master}
        sample="effects"
        disabled={false}
        onChange={setMaster}
      />
      <VolumeSlider
        label="Music"
        value={music}
        sample="music"
        disabled={false}
        onChange={setMusic}
      />
      <VolumeSlider
        label="Effects"
        value={effects}
        sample="effects"
        disabled={false}
        onChange={setEffects}
      />
      <p className="text-text-muted text-sm">
        Sound only plays after you join the church, and stops when this tab is in the background.
      </p>
    </div>
  );
}
