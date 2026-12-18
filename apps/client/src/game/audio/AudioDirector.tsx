import { CANDLE_SLOTS, areaAt, type AreaId } from "@church/shared";
import { useEffect } from "react";
import { useAudioStore } from "../../stores/audioStore";
import { useCandleStore } from "../../stores/candleStore";
import { useConnectionStore } from "../../stores/connectionStore";
import { usePlayerStore } from "../../stores/playerStore";
import { localPosition } from "../player/localPosition";
import { setActiveEngine } from "./activeEngine";
import { areaMusicCue, footstepGait } from "./directorRules";
import { musicArea } from "./areaHysteresis";
import { surfaceFor } from "./audioManifest";
import { createAudioEngine } from "./audioEngine";
import { crackleGain, nearestDistance } from "./crackleGain";
import { nextStep, type StepState } from "./footstepSchedule";

const AREA_TIMER_MS = 500;
const FOOTSTEP_TIMER_MS = 50; // 20 Hz
const CRACKLE_TIMER_MS = 100;

const SLOT_POSITIONS = new Map(CANDLE_SLOTS.map((slot) => [slot.id, { x: slot.x, z: slot.z }]));

/**
 * Drives the sound from the game state: area music, footsteps and the candle crackle. It reads
 * stores with `getState()` on timers (never in `useFrame`) and writes nothing. It plays only
 * while `connected`; the engine starts after a successful join and stops when the connection ends.
 */
export function AudioDirector() {
  const status = useConnectionStore((state) => state.status);
  const connected = status === "connected";

  useEffect(() => {
    if (!connected) return;
    const engine = createAudioEngine(useAudioStore.getState());
    setActiveEngine(engine);
    engine.start();

    const unsubscribe = useAudioStore.subscribe((settings) => engine.setSettings(settings));

    let area: AreaId | null = null;
    const updateArea = () => {
      area = musicArea(area, localPosition.x, localPosition.z);
      engine.playMusic(areaMusicCue(area));
    };
    updateArea();

    let step: StepState = { lastStepAt: null };
    const updateFootsteps = () => {
      const { animation, seatId, emote } = usePlayerStore.getState();
      const decision = nextStep(
        step,
        footstepGait(animation, seatId !== "", emote !== ""),
        performance.now(),
      );
      step = decision.next;
      if (decision.play) {
        engine.playFootstep(surfaceFor(areaAt(localPosition.x, localPosition.z)));
      }
    };

    const updateCrackle = () => {
      const lit = useCandleStore.getState().candles;
      const positions: { x: number; z: number }[] = [];
      for (const slotId of lit.keys()) {
        const position = SLOT_POSITIONS.get(slotId);
        if (position) positions.push(position);
      }
      const distance = nearestDistance(positions, localPosition.x, localPosition.z);
      engine.setCrackleLevel(crackleGain(distance, 1));
    };

    const timers = [
      setInterval(updateArea, AREA_TIMER_MS),
      setInterval(updateFootsteps, FOOTSTEP_TIMER_MS),
      setInterval(updateCrackle, CRACKLE_TIMER_MS),
    ];

    return () => {
      for (const timer of timers) clearInterval(timer);
      unsubscribe();
      setActiveEngine(null);
      engine.stopAll();
      engine.dispose();
    };
  }, [connected]);

  return null;
}
