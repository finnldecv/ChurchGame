import type { AnimationName } from "@church/shared";
import { SNAPSHOT_BUFFER_LENGTH, TELEPORT_DISTANCE } from "../settings/remoteSettings";

/** A remote player's pose. `y` is the feet height, as on the server. */
export interface RemotePose {
  x: number;
  y: number;
  z: number;
  rotY: number;
  anim: AnimationName;
}

interface Snapshot extends RemotePose {
  time: number;
}

const TWO_PI = Math.PI * 2;

/** The signed shortest rotation from `from` to `to`, in (-PI, PI]. */
export function shortestAngleDelta(from: number, to: number): number {
  let delta = (to - from) % TWO_PI;
  if (delta > Math.PI) delta -= TWO_PI;
  else if (delta <= -Math.PI) delta += TWO_PI;
  return delta;
}

/**
 * Timestamped poses of one remote player. `sample` returns the pose at a render time that
 * lies slightly in the past, blending the two snapshots around it. Pure: the caller supplies
 * every time value.
 */
export class SnapshotBuffer {
  private readonly snapshots: Snapshot[] = [];

  constructor(
    private readonly capacity = SNAPSHOT_BUFFER_LENGTH,
    private readonly teleportDistance = TELEPORT_DISTANCE,
  ) {}

  get length(): number {
    return this.snapshots.length;
  }

  push(time: number, pose: RemotePose): void {
    this.snapshots.push({ time, ...pose });
    if (this.snapshots.length > this.capacity) this.snapshots.shift();
  }

  /** Writes the pose at `renderTime` into `out`. False if the buffer is empty. */
  sample(renderTime: number, out: RemotePose): boolean {
    const list = this.snapshots;
    const count = list.length;
    if (count === 0) return false;

    const first = list[0] as Snapshot;
    const last = list[count - 1] as Snapshot;
    // Older than everything: the first pose. Newer than everything: hold the last (no
    // extrapolation, so a player who stopped does not overshoot).
    if (renderTime <= first.time) return copyPose(first, out);
    if (renderTime >= last.time) return copyPose(last, out);

    let index = count - 2;
    while (index > 0 && (list[index] as Snapshot).time > renderTime) index -= 1;
    const from = list[index] as Snapshot;
    const to = list[index + 1] as Snapshot;

    // The animation follows the snapshot the render time has reached, so feet and motion agree.
    const distance = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    if (distance > this.teleportDistance) return copyPose(from, out);

    const span = to.time - from.time;
    const t = span > 0 ? (renderTime - from.time) / span : 1;
    out.x = from.x + (to.x - from.x) * t;
    out.y = from.y + (to.y - from.y) * t;
    out.z = from.z + (to.z - from.z) * t;
    out.rotY = from.rotY + shortestAngleDelta(from.rotY, to.rotY) * t;
    out.anim = from.anim;
    return true;
  }
}

function copyPose(from: RemotePose, out: RemotePose): true {
  out.x = from.x;
  out.y = from.y;
  out.z = from.z;
  out.rotY = from.rotY;
  out.anim = from.anim;
  return true;
}
