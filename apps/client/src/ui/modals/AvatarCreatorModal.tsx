import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  BODY_PRESETS,
  DISPLAY_NAME_MAX,
  DISPLAY_NAME_MIN,
  OUTFIT_COLORS,
  OUTFIT_STYLES,
} from "@church/shared";
import { joinChurch } from "../../net/connection";
import { getStoredName } from "../../net/displayName";
import { refreshProfile } from "../../net/profileApi";
import { useAuthStore } from "../../stores/authStore";
import { useAvatarDraftStore } from "../../stores/avatarDraftStore";
import { useConnectionStore } from "../../stores/connectionStore";
import { useProfileStore } from "../../stores/profileStore";
import { useSceneStore } from "../../stores/sceneStore";
import { AuthSection } from "../auth/AuthSection";
import { SignInPanel } from "../auth/SignInPanel";
import { Button } from "../components/Button";
import { Modal } from "../components/Modal";
import { RadioCard, RadioGroup } from "../components/RadioGroup";
import { Swatch } from "../components/Swatch";
import { TextField } from "../components/TextField";
import { checkName, isJoinModalVisible } from "../joinState";
import { AvatarPreview } from "./AvatarPreview";
import { hasRewards, unlockChoices } from "./unlockChoices";

const noop = () => undefined;

/** A small body shape for a preset card, drawn from the same scales the 3D avatar uses. */
function PresetShape({ heightScale, widthScale }: { heightScale: number; widthScale: number }) {
  const height = 28 * heightScale;
  const width = 16 * widthScale;
  return (
    <svg width="24" height="28" viewBox="0 0 24 28" aria-hidden="true" className="shrink-0">
      <rect
        x={(24 - width) / 2}
        y={28 - height}
        width={width}
        height={height}
        rx={width / 2}
        fill="currentColor"
      />
    </svg>
  );
}

/**
 * A small neutral silhouette for an outfit style card: a torso that gets longer and wider with the
 * style number. Placeholder shapes, like the labels, until the real styles are named.
 */
function StyleShape({ index }: { index: number }) {
  const hem = 18 + index * 4;
  const spread = 4 + index * 2;
  return (
    <svg width="24" height="28" viewBox="0 0 24 28" aria-hidden="true" className="shrink-0">
      <circle cx="12" cy="5" r="4" fill="currentColor" />
      <path
        d={`M${9} 10 H${15} L${12 + spread} ${hem + 6} H${12 - spread} Z`}
        fill="currentColor"
      />
    </svg>
  );
}

export function AvatarCreatorModal() {
  const sceneReady = useSceneStore((state) => state.ready);
  const status = useConnectionStore((state) => state.status);
  const errorMessage = useConnectionStore((state) => state.errorMessage);
  const connectionLost = useConnectionStore((state) => state.connectionLost);
  const bodyPreset = useAvatarDraftStore((state) => state.bodyPreset);
  const outfitColor = useAvatarDraftStore((state) => state.outfitColor);
  const outfitStyle = useAvatarDraftStore((state) => state.outfitStyle);
  const setBodyPreset = useAvatarDraftStore((state) => state.setBodyPreset);
  const setOutfitColor = useAvatarDraftStore((state) => state.setOutfitColor);
  const setOutfitStyle = useAvatarDraftStore((state) => state.setOutfitStyle);
  const [name, setName] = useState(() => getStoredName() ?? "");
  const [startedWithName] = useState(() => name !== "");
  const [nameError, setNameError] = useState<string | undefined>();

  const signingIn = useAuthStore((state) => state.status === "signingIn");
  const signedIn = useAuthStore((state) => state.status === "signedIn");
  const authBusy = useAuthStore(
    (state) => state.status === "loading" || state.status === "linking",
  );
  const profile = useProfileStore((state) => state.profile);
  const profilePending = useProfileStore(
    (state) => state.status === "idle" || state.status === "loading",
  );
  // An account's saved look must be here before a join, or the join would overwrite it with this
  // device's. A guest never waits.
  const waiting = authBusy || (signedIn && profilePending);
  const styles = unlockChoices("outfitStyle", OUTFIT_STYLES, profile?.unlockedItems ?? []);
  const nameEdited = useRef(false);
  const connecting = status === "connecting";
  const open = isJoinModalVisible({ sceneReady, status });

  // Each time the creator opens it starts from the saved look. It stays put while a join fails
  // and is retried, so an edit is not lost.
  const resetDraft = useAvatarDraftStore((state) => state.reset);
  useEffect(() => {
    if (!open) return;
    resetDraft();
    nameEdited.current = false;
  }, [open, resetDraft]);

  // Signed in, the account's profile wins over what this device remembers (Spec 50).
  useEffect(() => {
    if (!open || !signedIn) return;
    useAvatarDraftStore.getState().untouch();
    nameEdited.current = false;
    void refreshProfile();
    return () => {
      useProfileStore.getState().reset();
      // Signed out (or back to guest): the account's look and name leave the form.
      if (useAuthStore.getState().status !== "signedIn") {
        resetDraft();
        setName(getStoredName() ?? "");
      }
    };
  }, [open, signedIn, resetDraft]);

  // A guest has badges too. Their profile is only needed once there is an outfit to earn.
  useEffect(() => {
    if (open && !signedIn && hasRewards("outfitStyle")) void refreshProfile();
  }, [open, signedIn]);

  useEffect(() => {
    if (!open || !signedIn || !profile) return;
    if (profile.avatar) useAvatarDraftStore.getState().prefill(profile.avatar);
    if (profile.displayName !== null && !nameEdited.current) {
      setName(profile.displayName);
      setNameError(undefined);
    }
  }, [open, signedIn, profile]);

  const validate = () => {
    const result = checkName(name);
    setNameError(result.ok ? undefined : result.message);
    return result;
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (connecting || waiting) return;
    const result = validate();
    if (result.ok) void joinChurch(result.name, { bodyPreset, outfitColor, outfitStyle });
  };

  return (
    <Modal
      open={open}
      onOpenChange={noop}
      dismissible={false}
      title={signingIn ? "Sign in" : "Choose how you look"}
      description={
        signingIn
          ? "Sign in or create an account, or go back to play as a guest."
          : "Pick a body, an outfit style, an outfit color and a display name, then enter the church."
      }
    >
      {signingIn ? (
        <SignInPanel />
      ) : (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3 sm:gap-4">
          {/* A short landscape phone has no room for the preview: hide it and scroll the form. */}
          <div className="short:hidden">
            <AvatarPreview />
          </div>
          <RadioGroup
            label="Body"
            value={bodyPreset}
            onValueChange={setBodyPreset}
            disabled={connecting}
          >
            {BODY_PRESETS.map((preset) => (
              <RadioCard
                key={preset.id}
                value={preset.id}
                label={preset.label}
                icon={
                  <PresetShape heightScale={preset.heightScale} widthScale={preset.widthScale} />
                }
              />
            ))}
          </RadioGroup>
          <RadioGroup
            label="Outfit style"
            value={outfitStyle}
            onValueChange={setOutfitStyle}
            disabled={connecting}
          >
            {styles.map((style, index) => (
              <RadioCard
                key={style.id}
                value={style.id}
                label={style.label}
                disabled={style.lockedNote !== undefined}
                note={style.lockedNote}
                icon={<StyleShape index={index} />}
              />
            ))}
          </RadioGroup>
          <RadioGroup
            label="Outfit color"
            value={outfitColor}
            onValueChange={setOutfitColor}
            disabled={connecting}
            className="grid grid-cols-5 justify-items-center gap-2"
          >
            {OUTFIT_COLORS.map((color) => (
              <Swatch key={color.id} value={color.id} label={color.label} hex={color.hex} />
            ))}
          </RadioGroup>
          <TextField
            label="Your name"
            value={name}
            onChange={(event) => {
              nameEdited.current = true;
              setName(event.target.value);
            }}
            onBlur={() => {
              if (name) validate();
            }}
            help={`${DISPLAY_NAME_MIN}–${DISPLAY_NAME_MAX} characters`}
            error={nameError}
            autoComplete="nickname"
            autoFocus={!startedWithName}
            disabled={connecting}
          />
          {status === "error" && (
            <p role="alert" className="text-state-error text-sm">
              {errorMessage ?? "Could not connect to server"}
            </p>
          )}
          <Button
            type="submit"
            disabled={connecting}
            autoFocus={startedWithName}
            // Not `disabled`: the button keeps the focus it was given.
            {...(waiting && { "aria-disabled": true })}
          >
            {connecting
              ? "Joining…"
              : waiting
                ? "Loading your profile…"
                : status === "error"
                  ? connectionLost
                    ? "Rejoin"
                    : "Retry"
                  : "Enter the church"}
          </Button>
          <AuthSection />
        </form>
      )}
    </Modal>
  );
}
