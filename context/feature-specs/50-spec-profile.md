# Feature Spec 50 — Profile (Phase 6, part 2 of 5)

| | |
|---|---|
| **Phase** | 6 — Accounts & persistence (`docs/project-plan.md` §5) |
| **Units** | 6.4 Avatar table and saving the look, 6.5 Profile route and screen |
| **Estimate** | ≈ 1.5 days |
| **Status** | Not started |
| **Depends on** | Spec 49 — Accounts and guest upgrade |
| **Blocks** | Specs 51, 52, 53 |

Phase 6 split: see Spec 49.

## 1. Goal

The name and look belong to the player, not to the device, and the player can see their profile:
display name, avatar and unlocked items.

**Done when:** a signed-in player picks a name and a look on one device, signs in on another, and
the creator opens with the same name and look. The profile screen shows them.

## 2. References

- `context/architecture.md` — Storage Model (`Avatar` table, Phase 6), Invariants 1–6
- `context/code-standards.md` — API Routes, Data and Storage
- `context/ui-context.md` — modals, top-right buttons, `Modal`, `Panel`
- `context/project-overview.md` — "Persistent profile: avatar, unlocked items"
- `docs/project-plan.md` §4.4, §5 Phase 6
- Spec 21 (localStorage avatar), Spec 49

## 3. Scope

### In scope

- `Avatar` table, saved by the server when a join is accepted
- `GET /api/profile`
- A profile modal (read only), and the creator prefilled from the account

### Out of scope

- Editing the look inside the hall (still by rejoining; open question in the tracker)
- Badges and streak in the profile (Spec 51), unlocking (Spec 52)
- Showing one player's profile to another

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| `Avatar` | `userId` (primary key, foreign key to `User`, cascade), `bodyPreset`, `outfitColor`, `outfitStyle`, `unlockedItems` (string list, default empty), `updatedAt`. The name is `User.displayName`. | Plan §4.4; ids match `shared/avatar.ts` |
| Who saves | The server, in `onJoin`, from the validated and moderated `client.auth`. No write route. | One path; nothing new to validate |
| Failure | A failed save is logged without the name and never blocks the join | Play never depends on it |
| Guests | Saved too (they have a row), so the look follows an upgrade. localStorage stays as before. | Spec 49: upgrade keeps data |
| Creator prefill | Signed in: the profile wins over localStorage. No profile yet or request failed: localStorage, then `DEFAULT_AVATAR`. | Plan "done when": same avatar on another device |
| Upgrade | An account with no `Avatar` yet uses this device's choice, saved at the next join | Nothing is lost |
| Route | `GET /api/profile` (bearer, guest or account), response `{ data: { displayName, avatar, unlockedItems, isAccount } }`; `displayName` and `avatar` may be null. 60/min per IP. `503 UNAVAILABLE` without a database. Only your own. | Code standards |
| Old ids | Read field by field with the `shared` lookups, so a removed id falls back to the default | Same rule as Spec 21 |
| Screen | A "Profile" icon button (Lucide `User`) in the top-right group opening the shared `Modal`: name, body, outfit style and color by label, "Unlocked items" (empty state "Nothing unlocked yet."). A guest also sees "Sign in to keep your profile on other devices." | `ui-context.md` |

## 5. Files created or changed by this spec

```
packages/shared/src/profile.ts (+ test)       # path, response schema
apps/server/
├─ prisma/schema.prisma, migrations/<ts>_add_avatar/
└─ src/{services/profileService.ts, services/profileStore.ts, api/profile.ts} (+ tests)
   rooms/ChurchRoom.ts                        # save on join
apps/client/src/
├─ net/profileApi.ts, stores/profileStore.ts
└─ ui/modals/ProfileModal.tsx, ui/modals/AvatarCreatorModal.tsx
```

## 6. Implementation units

---

### Unit 6.4 — Avatar table and saving the look

**Boundary:** `apps/server/`

**Tasks:** migration first and verify it; then `profileStore`/`profileService` with a memory store,
and the save in `onJoin` (room tests: saved after an accepted join, nothing saved on a refused one,
a failing store does not stop the join).

**Verify:** fresh and existing databases migrate; the row matches what a second client sees; tests,
typecheck, lint and build pass.

---

### Unit 6.5 — Profile route and screen

**Boundary:** `packages/shared/`, `apps/server/src/api/`, `apps/client/src/`

**Tasks:** shared schema → route and tests (no token, guest, account, no database) → `net/` and
store → modal and creator prefill. A slow or failed profile request never delays guest entry.

**Verify**

- The "done when" of §1 with two browser profiles.
- A name with `<img src=x onerror=alert(1)>` shows as text or is refused.
- Keyboard: open, close, focus returns to the button. 375 px: the top-right group and the modal fit.
- With no database the button's modal shows one fixed "not available" line and play continues.

## 7. Invariants that apply

- **#1** the route is validated and rate limited
- **#2** only moderated names are stored
- **#3** names are plain text
- **#4** schema and ids in `shared`
- **#5** the request lives in `net/`
- **#6** the server writes the profile

## 8. Definition of done

- [ ] Units 6.4–6.5 complete and verified
- [ ] `typecheck`, `lint`, `format:check`, `test`, `build`, `assets:check` pass
- [ ] `context/architecture.md` (`Avatar`, route, prefill order), `ui-context.md` (Profile button
      and modal), `progress-tracker.md`

## 9. Open questions (defaults used)

- Should the profile edit the name and look, or only show them? Default: show only; the creator
  edits on the next join.
- Do guests see the profile? Default: yes, with the sign-in line.
