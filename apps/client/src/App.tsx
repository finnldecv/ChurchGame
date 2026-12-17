import { useEffect } from "react";
import { GameCanvas } from "./game/GameCanvas";
import { connectToChurch, disconnectFromChurch } from "./net/connection";
import { ConnectionStatus } from "./ui/ConnectionStatus";
import { TopRightButtons } from "./ui/hud/TopRightButtons";
import { LoadingScreen } from "./ui/LoadingScreen";

export function App() {
  useEffect(() => {
    void connectToChurch();
    return () => {
      void disconnectFromChurch();
    };
  }, []);

  return (
    <main className="relative h-full w-full overflow-hidden">
      <GameCanvas />
      <ConnectionStatus />
      <TopRightButtons />
      <LoadingScreen />
    </main>
  );
}
