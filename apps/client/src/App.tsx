import { useEffect } from "react";
import { GameCanvas } from "./game/GameCanvas";
import { useAreaTracker } from "./game/player/useAreaTracker";
import { leaveChurch, resumeChurch } from "./net/connection";
import { AuthRoot } from "./ui/auth/AuthRoot";
import { Toast } from "./ui/components/Toast";
import { ConnectionStatus } from "./ui/ConnectionStatus";
import { ActionBar } from "./ui/hud/ActionBar";
import { PlayerCard } from "./ui/hud/PlayerCard";
import { BottomLeft } from "./ui/hud/BottomLeft";
import { InteractionPrompt } from "./ui/hud/InteractionPrompt";
import { TopRightButtons } from "./ui/hud/TopRightButtons";
import { VirtualJoystick } from "./ui/hud/VirtualJoystick";
import { useInputMode } from "./ui/hud/useInputMode";
import { useKeyboardInset } from "./ui/hud/useKeyboardInset";
import { useInteractKey } from "./ui/hud/useInteractKey";
import { useCandleAction } from "./ui/hud/candleAction";
import { usePrayerWallAction } from "./ui/hud/prayerWallAction";
import { useSitAction } from "./ui/hud/sitAction";
import { useVerseAction } from "./ui/hud/verseAction";
import { LoadingScreen } from "./ui/LoadingScreen";
import { AvatarCreatorModal } from "./ui/modals/AvatarCreatorModal";
import { CandleModal } from "./ui/modals/CandleModal";
import { CandleReadCard } from "./ui/modals/CandleReadCard";
import { PrayerWallModal } from "./ui/modals/PrayerWallModal";
import { ReportModal } from "./ui/modals/ReportModal";
import { VerseCard } from "./ui/modals/VerseCard";

export function App() {
  useInteractKey();
  useInputMode();
  useKeyboardInset();
  useAreaTracker();
  useSitAction();
  useCandleAction();
  usePrayerWallAction();
  useVerseAction();

  useEffect(() => {
    // Joining is a deliberate step (AvatarCreatorModal). The one exception is taking back a place held
    // for this tab a moment ago (reload within the server's grace window).
    void resumeChurch();
    return () => {
      void leaveChurch();
    };
  }, []);

  return (
    <main className="relative h-dvh w-full overflow-hidden">
      <GameCanvas />
      <VirtualJoystick />
      <ConnectionStatus />
      <PlayerCard />
      <TopRightButtons />
      <InteractionPrompt />
      <ActionBar />
      <BottomLeft />
      <AuthRoot />
      <AvatarCreatorModal />
      <ReportModal />
      <CandleModal />
      <CandleReadCard />
      <PrayerWallModal />
      <VerseCard />
      <Toast />
      <LoadingScreen />
    </main>
  );
}
