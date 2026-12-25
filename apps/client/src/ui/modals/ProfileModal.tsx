import { useEffect, type RefObject } from "react";
import { bodyPresetFor, outfitColorFor, outfitStyleFor, type Profile } from "@church/shared";
import { refreshProfile } from "../../net/profileApi";
import { useAuthStore } from "../../stores/authStore";
import { useProfileStore } from "../../stores/profileStore";
import { Modal } from "../components/Modal";

const UNAVAILABLE_TEXT = "Your profile isn't available right now.";
const NOT_SAVED = "Not saved yet";

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-text-muted">{label}</dt>
      <dd className="min-w-0 font-semibold break-words">{value}</dd>
    </div>
  );
}

function ProfileDetails({ profile }: { profile: Profile }) {
  const signInExists = useAuthStore((state) => state.configured);
  const { displayName, avatar, unlockedItems, isAccount } = profile;
  return (
    <div className="flex flex-col gap-4">
      <dl className="flex flex-col gap-2">
        <Field label="Name" value={displayName ?? NOT_SAVED} />
        <Field label="Body" value={avatar ? bodyPresetFor(avatar.bodyPreset).label : NOT_SAVED} />
        <Field
          label="Outfit style"
          value={avatar ? outfitStyleFor(avatar.outfitStyle).label : NOT_SAVED}
        />
        <Field
          label="Outfit color"
          value={avatar ? outfitColorFor(avatar.outfitColor).label : NOT_SAVED}
        />
      </dl>
      <section className="flex flex-col gap-1">
        <h3 className="font-semibold">Unlocked items</h3>
        {unlockedItems.length === 0 ? (
          <p className="text-text-muted text-sm">Nothing unlocked yet.</p>
        ) : (
          <ul className="text-sm">
            {unlockedItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
      </section>
      {!isAccount && signInExists && (
        <p className="text-text-muted text-sm">Sign in to keep your profile on other devices.</p>
      )}
    </div>
  );
}

interface ProfileModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
}

/** The player's own profile, read only (Spec 50). The look is changed in the creator. */
export function ProfileModal({ open, onOpenChange, returnFocusRef }: ProfileModalProps) {
  const status = useProfileStore((state) => state.status);
  const profile = useProfileStore((state) => state.profile);

  useEffect(() => {
    if (open) void refreshProfile();
  }, [open]);

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      returnFocusRef={returnFocusRef}
      title="Profile"
      description="Your display name, avatar and unlocked items."
    >
      {status === "ready" && profile ? (
        <ProfileDetails profile={profile} />
      ) : (
        <p role="status" className="text-text-muted text-sm">
          {status === "unavailable" ? UNAVAILABLE_TEXT : "Loading your profile…"}
        </p>
      )}
    </Modal>
  );
}
