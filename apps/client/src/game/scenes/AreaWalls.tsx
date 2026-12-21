import { GreyboxWall, type WallPart } from "./GreyboxWall";
import type { WallLine } from "./wallSegments";

export interface WallSpec {
  line: WallLine;
  color: string;
  height?: number;
}

interface AreaWallsProps {
  walls: readonly WallSpec[];
  part: WallPart;
}

/** The wall lines of one area, as colliders, grey-box meshes or both. */
export function AreaWalls({ walls, part }: AreaWallsProps) {
  return (
    <>
      {walls.map(({ line, color, height }) => (
        <GreyboxWall
          key={`${line.along}-${line.fixed}-${line.from}`}
          line={line}
          color={color}
          height={height}
          part={part}
        />
      ))}
    </>
  );
}
