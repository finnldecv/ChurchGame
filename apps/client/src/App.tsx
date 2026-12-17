import { useEffect } from "react";
import { GameCanvas } from "./game/GameCanvas";
import { leaveChurch, resumeChurch } from "./net/connection";
import { Toast } from "./ui/components/Toast";
import { ConnectionStatus } from "./ui/ConnectionStatus";
import { ActionBar } from "./ui/hud/ActionBar";
import { BottomLeft } from "./ui/hud/BottomLeft";
import { InteractionPrompt } from "./ui/hud/InteractionPrompt";
import { TopRightButtons } from "./ui/hud/TopRightButtons";
import { useInteractKey } from "./ui/hud/useInteractKey";
import { useSitAction } from "./ui/hud/sitAction";
import { LoadingScreen } from "./ui/LoadingScreen";
import { AvatarCreatorModal } from "./ui/modals/AvatarCreatorModal";
import { ReportModal } from "./ui/modals/ReportModal";

export function App() {
  useInteractKey();
  useSitAction();

  useEffect(() => {
    // Joining is a deliberate step (AvatarCreatorModal). The one exception is taking back a place held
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
      <InteractionPrompt />
      <ActionBar />
      <BottomLeft />
      <AvatarCreatorModal />
      <ReportModal />
      <Toast />
      <LoadingScreen />
    </main>
  );
}
