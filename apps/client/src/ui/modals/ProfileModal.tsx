import { useEffect, type RefObject } from "react";
import { CalendarDays, Flame } from "lucide-react";
import {
  badgeById,
  bodyPresetFor,
  outfitColorFor,
  outfitStyleFor,
  type BadgeId,
  type Profile,
} from "@church/shared";
import { refreshProfile } from "../../net/profileApi";
import { useAuthStore } from "../../stores/authStore";
import { useProfileStore } from "../../stores/profileStore";
import { Modal } from "../components/Modal";
import { itemLabel } from "./unlockChoices";

const UNAVAILABLE_TEXT = "Your profile isn't available right now.";
const NOT_SAVED = "Not saved yet";
const BADGE_ICONS = { "streak-7": CalendarDays, "candles-10": Flame } satisfies Record<
  BadgeId,
  typeof Flame
>;

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-text-muted">{label}</dt>
      <dd className="min-w-0 font-semibold break-words">{value}</dd>
    </div>
  );
}

/** Earned badges only (Spec 51). An id from a newer server is skipped. */
function Badges({ earned }: { earned: Profile["badges"] }) {
  const known = earned.flatMap(({ id }) => badgeById(id) ?? []);
  return (
    <section className="flex flex-col gap-1">
      <h3 className="font-semibold">Badges</h3>
      {known.length === 0 ? (
        <p className="text-text-muted text-sm">No badges yet.</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {known.map(({ id, label }) => {
            const Icon = BADGE_ICONS[id];
            return (
              <li key={id} className="flex items-center gap-2">
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                {label}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function ProfileDetails({ profile }: { profile: Profile }) {
  const signInExists = useAuthStore((state) => state.configured);
  const { displayName, avatar, unlockedItems, isAccount, streak, badges } = profile;
  // An item from a newer server has no name here, so it is skipped, like a badge.
  const unlocked = unlockedItems.flatMap((id) => {
    const label = itemLabel(id);
    return label ? [{ id, label }] : [];
  });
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
        <Field label="Days in a row" value={String(streak)} />
      </dl>
      <Badges earned={badges} />
      <section className="flex flex-col gap-1">
        <h3 className="font-semibold">Unlocked items</h3>
        {unlocked.length === 0 ? (
          <p className="text-text-muted text-sm">Nothing unlocked yet.</p>
        ) : (
          <ul className="text-sm">
            {unlocked.map(({ id, label }) => (
              <li key={id}>{label}</li>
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

/** The player's own profile, read only (Specs 50, 51). The look is changed in the creator. */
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
      description="Your display name, avatar, badges and unlocked items."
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
