import { useEffect } from "react";
import { GameCanvas } from "./game/GameCanvas";
import { leaveChurch } from "./net/connection";
import { ConnectionStatus } from "./ui/ConnectionStatus";
import { TopRightButtons } from "./ui/hud/TopRightButtons";
import { LoadingScreen } from "./ui/LoadingScreen";
import { JoinModal } from "./ui/modals/JoinModal";

export function App() {
  useEffect(() => {
    // Joining is a deliberate step (JoinModal). Only the leave path lives here.
    return () => {
      void leaveChurch();
    };
  }, []);

  return (
    <main className="relative h-full w-full overflow-hidden">
      <GameCanvas />
      <ConnectionStatus />
      <TopRightButtons />
      <JoinModal />
      <LoadingScreen />
    </main>
  );
}
