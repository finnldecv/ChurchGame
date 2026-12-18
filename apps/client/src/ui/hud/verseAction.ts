import { useEffect } from "react";
import { ensureTodaysVerse } from "../../net/verseApi";
import { useVerseStore } from "../../stores/verseStore";
import { registerInteractionAction } from "./interactionActions";

/**
 * Registers the welcome board action: using the board opens the verse card, and makes sure the
 * store holds today's verse (instant when it was fetched already, one retry if it failed).
 */
export function registerVerseAction(): () => void {
  return registerInteractionAction("welcomeBoard", {
    run: () => {
      useVerseStore.getState().openCard();
      void ensureTodaysVerse();
    },
  });
}

/** Mounted once in `App`. */
export function useVerseAction(): void {
  useEffect(() => registerVerseAction(), []);
}
