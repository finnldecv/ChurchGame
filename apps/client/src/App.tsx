import { useEffect } from "react";
import { GameCanvas } from "./game/GameCanvas";
import { leaveChurch, resumeChurch } from "./net/connection";
import { Toast } from "./ui/components/Toast";
import { ConnectionStatus } from "./ui/ConnectionStatus";
import { ActionBar } from "./ui/hud/ActionBar";
import { BottomLeft } from "./ui/hud/BottomLeft";
import { TopRightButtons } from "./ui/hud/TopRightButtons";
import { LoadingScreen } from "./ui/LoadingScreen";
import { JoinModal } from "./ui/modals/JoinModal";
import { ReportModal } from "./ui/modals/ReportModal";

export function App() {
  useEffect(() => {
    // Joining is a deliberate step (JoinModal). The one exception is taking back a place held
    // for this tab a moment ago (reload within the server's grace window).
    void resumeChurch();
    return () => {
      void leaveChurch();
    };
  }, []);

  return (
    <main className="relative h-full w-full overflow-hidden">
      <GameCanvas />
      <ConnectionStatus />
      <TopRightButtons />
      <ActionBar />
      <BottomLeft />
      <JoinModal />
      <ReportModal />
      <Toast />
      <LoadingScreen />
    </main>
  );
}
