# UI Context

## Theme

Warm, gentle and welcoming, in our own original style. The 3D world is
always visible behind the interface, so UI is laid over the canvas instead of
filling the page. Panels are warm cream surfaces with soft shadows, rounded
corners and gold accents that suggest candlelight. Stained-glass blue is the
secondary accent. Text is warm dark brown, never pure black. Light theme
only. The 3D world provides the mood (bright daytime courtyard, candlelit
interior). Modals blur and dim the world behind them. Motion is soft and slow
(150–250 ms ease-out). Nothing flashes or bounces aggressively.

## Colors

All components must use these tokens, exposed as Tailwind theme colors. No
hardcoded hex values.

| Role                      | CSS Variable              | Value                     |
| ------------------------- | ------------------------- | ------------------------- |
| Page background (loading) | `--bg-base`               | `#1F1A16`                 |
| Surface (panels, modals)  | `--bg-surface`            | `#FBF6EC`                 |
| Surface muted (inputs)    | `--bg-surface-muted`      | `#F1E8D8`                 |
| HUD translucent surface   | `--bg-hud`                | `rgba(43, 33, 24, 0.7)`   |
| Modal backdrop            | `--bg-overlay`            | `rgba(31, 26, 22, 0.45)`  |
| Primary text              | `--text-primary`          | `#3A2E22`                 |
| Muted text                | `--text-muted`            | `#6F5F4D`                 |
| Text on dark / HUD        | `--text-inverse`          | `#FBF6EC`                 |
| Primary accent (gold)     | `--accent-primary`        | `#D9A441`                 |
| Primary accent hover      | `--accent-primary-hover`  | `#C48F2E`                 |
| Secondary accent (glass)  | `--accent-secondary`      | `#5B84B1`                 |
| Candle glow               | `--accent-candle`         | `#FFC86B`                 |
| Border                    | `--border-default`        | `#E3D6C1`                 |
| Focus ring                | `--border-focus`          | `#A87413`                 |
| Error                     | `--state-error`           | `#C0483D`                 |
| Success                   | `--state-success`         | `#4E8F5A`                 |
| Warning                   | `--state-warning`         | `#D98E2B`                 |

Avatar outfit colors are game data defined in `packages/shared`, not UI
tokens. The world's colors (sky, stone, wood, glass, greenery) are defined in
`art-style-guide.md` and `apps/client/src/game/scenes/palette.ts`; the swatches that
mirror a token (gold, glass blue, candle flame) must match it.

**Contrast audit (Spec 29, 2026-12-21; fixes applied in Spec 38, 2026-12-22).** Four pairs
failed WCAG AA and were fixed: `--text-muted` (now `#6F5F4D`), `--bg-hud` alpha (now 0.70),
and `--border-focus` (now `#A87413`; the gold accent itself is unchanged). All pairs now
pass. See `art-style-guide.md` section 11 for the numbers.

## Typography

| Role                          | Font            | Variable         |
| ----------------------------- | --------------- | ---------------- |
| UI text                       | Nunito          | `--font-sans`    |
| Headings, verses, scripture   | Lora            | `--font-serif`   |
| Code/mono (dev overlays only) | JetBrains Mono  | `--font-mono`    |

- Base UI size 15px desktop, 16px mobile (prevents iOS zoom on inputs).
- Name tags above avatars: `--font-sans`, semibold, with a subtle dark
  outline or backdrop so they read on any background.
- Daily verse and prayer wall cards use `--font-serif`.
- Fonts must support Vietnamese diacritics. Nunito and Lora both do.

## Border Radius

| Context                         | Class          |
| ------------------------------- | -------------- |
| Inline / small UI (chips, tags) | `rounded-lg`   |
| Inputs, secondary buttons       | `rounded-xl`   |
| Primary buttons                 | `rounded-full` |
| Cards / panels / HUD groups     | `rounded-2xl`  |
| Modals / overlays               | `rounded-3xl`  |
| Color swatches, avatar badges   | `rounded-full` |

## Component Library

- A `Button` that becomes disabled while focused uses `aria-disabled` (ignores clicks and submit) and keeps focus; it is plainly `disabled` once focus leaves.
- Collapsing the chat from the keyboard moves focus to "Open chat"; a mouse collapse does not.

Custom components built with Tailwind on top of **Radix UI primitives**
(Dialog, Popover, Tabs, Slider, Tooltip) for accessibility. Reusable
primitives live in `apps/client/src/ui/components/` (`Button`, `IconButton`,
`Panel`, `Modal`, `Input`, `Tabs`, `Swatch`, `Toast`). Build features from
these primitives instead of styling one-off elements. Built so far:
`IconButton` (tooltip is the native `title`), `Button` (`primary` pill /
`secondary` rounded-xl, 44 px min), `TextField` (label, help text, error text
with `role="alert"`, 16 px input text; it is the `Input` primitive), `Modal`
(focus returns after close, Spec 34: to `returnFocusRef` if given, else to the element that had focus when it
opened, else the Interact/Stand button (`data-focus-fallback="interact"`), else the canvas container
(`data-focus-fallback="canvas"`); see `ui/components/focusReturn.ts`, never the page body;
every card is capped at 90 percent of the viewport height from 640 px up and scrolls inside (the avatar creator is
taller than a 600 to 800 px window; Spec 37 fix); `dismissible={false}` removes the close button and ignores Esc and overlay
clicks, used by `AvatarCreatorModal`), `Tabs`, `RadioGroup` + `RadioCard` (Radix
Radio Group: one tab stop, arrow keys move; the selected card shows a check mark and a thicker
border), `Swatch` (a radio item: `rounded-full`, 44 px, `aria-label` = the color name, a check on
the selected one; its fill is the palette hex from `shared`, not a token). In-world UI (name tags,
speech bubbles, interaction prompts) uses drei `<Html>` or `<Text>` and the
same tokens.

Name tag (`game/remote/NameTag.tsx`): a `rounded-full` pill on `bg-bg-hud`
with `text-text-inverse`, `--font-sans` semibold 14 px and a soft text shadow,
`max-w-40` with an ellipsis, `pointer-events: none`, drei `<Html center>` with
`zIndexRange` [5, 0] (under the HUD at z-10, the loading screen and modals).
Anchored above the head of the avatar's body preset (`avatarHeights.ts`, Spec 31: the head plus a 0.35 m margin, so a child's tag sits lower than a man's). Shown only for the 12 nearest remote players within 20 m. Never for the local
player. Tags are not occluded by walls (accepted for Phase 2).

Avatar creator (`ui/modals/AvatarCreatorModal.tsx`, Spec 20; it replaced the join modal and is the
same `Modal`: not dismissible, ~420 px, a full-screen sheet under 640 px). Top to bottom: heading
"Choose how you look", a rotating preview (`AvatarPreview`: a second small `<Canvas>`, pixel ratio
1, no shadows, one directional light plus a weak ambient one, about 20°/s, still under
`prefers-reduced-motion`; it exists only while the modal is open, 128 px tall under 640 px and
200 px from 640 px up), "Body" (three `RadioCard`s with a small silhouette and a text label),
"Outfit style" (Spec 32: three `RadioCard`s, ids `outfit-1..3`, placeholder labels "Style 1..3", a neutral silhouette
each; arrow keys as for Body; the preview shows the style once the avatar model exists),
"Outfit color" (eight `Swatch`es in a 4-column grid), "Your name" (rules from Spec 11), the primary
"Enter the church" button ("Joining…", "Retry", "Rejoin" as before). Focus starts in the name
field when it is empty, otherwise on the button. With the style group it may scroll inside the modal at 375 × 667 (controls stay 44 px). Each time it
opens, the body and color start from the player's last accepted look (Spec 21, localStorage
`church.avatar`; the default on a first visit). An edit is kept while a join fails and is retried,
and a look the server refused resets to the default.

Signed in (Spec 50), the account's name and look replace the device's once the profile arrives, without
overwriting anything changed meanwhile. Until then the primary button reads "Loading your profile…"
(`aria-disabled`, so it keeps focus). Signing out puts the device's choice back.

Sign-in controls (Spec 49, `ui/auth/`; nothing shows without a publishable key). Under "Enter the church":
a secondary button "Sign in or create account"; while loading or linking, a muted "Loading sign-in…" or
"Signing in…" with "Play as guest"; after a failure, a fixed error line with "Try again" and "Play as guest";
signed in, "Signed in" with "Sign out". All are inert while a join is in progress. While signing in, the same
modal is retitled "Sign in" and shows Clerk's form inline (themed with the color and font tokens) above a
"Back" button: a second pop-up would sit outside the dialog's focus loop.

## Layout Patterns

- **Game screen:** full-viewport R3F canvas. All UI is laid over it with
  absolute positioning and `pointer-events: none` containers.
- **Top-left status pill (`ui/ConnectionStatus.tsx`):** a `role="status"` live
  region, so changes are announced and never rely on color alone. Text:
  "Connected · Hall N" (just "Connected" if the hall is unknown),
  "Reconnecting…", "Connection lost" (red, with the creator modal reopening as
  "Rejoin"), "Connecting…", "Not connected".
- **Top-left player card (`ui/hud/PlayerCard.tsx`, Spec 34):** under the status pill (top 56 px), a `rounded-2xl`
  `--bg-hud` card with a `rounded-full` badge in the outfit color (the palette hex from `shared`, a 2 px
  `text-inverse` ring), the display name (semibold, truncated, plain text) and "Hall N · Area" under it. The area
  comes from `areaAt` of the local position every 500 ms (`game/player/useAreaTracker.ts`, `stores/areaStore.ts`
  writes only on a change); labels are `settings/areaLabels.ts` (Courtyard, Nave, Chapel, Garden: wording still open).
  A `role="group"` named "Your character", **not** a live region (the area would chatter). Hidden before the join,
  while the creator is open and without a name. At 375 px it is at most `100% - 9.5rem` wide; it sits below the top-right buttons.
- **Top-right:** icon buttons: Profile, People, Friends and Settings are built. Notice board/events (Phase 7) and help
  (no content yet, nothing invented) are not. Friends shows only when accounts are configured. Under 640 px the gap
  between the buttons is 4 px and the connection pill is at most `100% - 13.5rem` wide, wrapping long text, so four
  buttons fit beside it at 375 px.
- **Bottom-left:** chat panel (collapsible, translucent `--bg-hud`) with an
  input. On mobile it collapses into a chat button, and the joystick takes
  this corner.
- **Chat panel (`ui/chat/`, Spec 16):** bottom-left `rounded-2xl` `--bg-hud` panel (w-80, full width
  under 640 px as a bottom sheet of at most 50 percent height) with header, `role="log"`
  `aria-live="polite"` message list (`Name: text`, name semibold, text nodes only), a 16 px
  input with a hidden label "Chat message", a send button and a counter from 150 characters.
  Starts open at 640 px and above, collapsed (round chat button, unread badge up to "9+")
  below. `Enter` with nothing focused opens it and focuses the input; `Esc` blurs it. Game keys
  are ignored while a text field has focus. Notices (one line, `--state-warning`, gone after
  5 s): rate_limited "You're sending messages too fast."; slow_mode "Slow mode is on. Try again
  in N s."; too_long "That message is too long."; duplicate "You just sent that."; empty none.
- **Speech bubble (`game/remote/SpeechBubble.tsx`):** drei `<Html>` above the name tag
  (fixed 22 px gap; anchored from the same preset-aware head height), `rounded-2xl` `bg-surface`, `max-w-48`, 14 px, small tail,
  `pointer-events: none`. Latest message only, cut to 80 characters, 6 s then a 250 ms fade.
  Local player and the nearest 12 remote players within 20 m.
- **Bottom-center:** action bar (emotes, interact, sit/stand) with icon +
  label. The emote wheel opens from here.
- **Action bar (`ui/hud/ActionBar.tsx`, Spec 19):** `pointer-events: none` container, bottom-center,
  buttons `pointer-events: auto`, 44 px targets. Holds the Emote button and the Interact button; **while
  seated the Interact button is replaced by a Stand button** (PersonStanding icon, "Stand", same pill look,
  `aria-disabled` when not connected) that sends `stand`, and the Emote button is `aria-disabled` with the
  title "Stand up to use emotes" (Spec 23; Emote + Stand span x 75 to 300 at 375 px, clear of the chat
  button). The **Interact button** (Pointer icon + the target's verb, `bg-hud` `rounded-full`) shows
  "Interact" and uses `aria-disabled` (dimmed, not `disabled`) while nothing is in range; on a phone its
  text is cut at `max-w-32` so the bar stays clear of the chat button (checked at 375 px). Its click runs
  the same `runInteraction` as the prompt and the `E` key. From 640 to 1023 px it steps right of the open chat panel (left edge at
  352 px) instead of sitting on it; under 640 px the chat is a 44 px button at the left edge and the
  bar stays centered (checked at 375 px).
- **Emote wheel (`ui/hud/EmoteWheel.tsx`, `emoteWheelLayout.ts`, Spec 19):** the Emote button is a pill
  (`bg-hud`, Smile icon, "Emote") that opens a Radix Popover above it: a 264 px `rounded-3xl`
  `bg-surface` square with four 96 x 64 `rounded-xl` wedge buttons (icon **and** label, plus the number
  key 1 to 4) around a 44 px center close button. Clockwise from the top: Wave (Hand), Bow
  (ChevronsDown), Pray (HandHeart), Kneel (ArrowDownToLine). Selecting closes the wheel and sends the
  emote. `Esc`, an outside click and the center button close it; focus returns to the Emote button.
  Arrow keys move around the ring (wraps), Home/End jump, Enter or Space pick, `1`-`4` pick while it is
  open (ignored while a text field has focus). The button uses `aria-disabled` (not `disabled`, so it
  keeps focus and its ring) while the connection is not `connected` or the avatar is walking or
  running, and an open wheel closes when that happens.
- **Center-bottom (contextual):** interaction prompt.
- **Interaction prompt (`ui/hud/InteractionPrompt.tsx`, Spec 22):** a `rounded-full` `bg-hud` pill, 44 px
  high, 68 px above the screen bottom (just over the action bar, steps right of the chat panel at
  640 to 1023 px like the bar). A `<button>` with `pointer-events: auto` inside a `pointer-events: none`
  `role="status"` wrapper, so the verb is announced when it appears and a click or tap runs the action.
  Shows a key cap "E" (`rounded-lg`, `bg-surface`, `aria-hidden`) and the verb ("Sit", "Light a candle",
  "Open the prayer wall", "Read the verse", from `settings/interactionLabels.ts`; **"Stand" while seated**,
  when the target is the pew or bench you sit in, set by `ui/hud/sitAction.ts`); on touch
  (`(pointer: coarse)`) only the verb. Shown only while `interactionStore.targetId` is set, so never
  while typing, with a modal or the emote wheel open, or while not connected. `E` is read by
  `ui/hud/useInteractKey.ts` (repeats and typing targets ignored).
- **Sit refusals (Spec 23):** a toast with one fixed line per reason (`SIT_REJECTED_MESSAGES` in
  `settings/interactionLabels.ts`): "That seat row is full.", "Walk a little closer to sit.", "You cannot
  sit there.", "You are already sitting."
- **Modals:** centered `--bg-surface` card, `rounded-3xl`, max width
  ~420 px (avatar creator, candle intention) or ~720 px (prayer wall), with a
  `--bg-overlay` backdrop and `backdrop-blur`. Full-screen sheet on mobile.
- **Toasts / announcements:** top-center, auto-dismiss after 4 s, max 3 stacked
  (`ui/components/Toast.tsx`, `showToast(text)` from `stores/toastStore.ts`).
- **Profile modal (Spec 50):** `ui/modals/ProfileModal.tsx`, opened by the Lucide `User` button, the shared
  `Modal`, read only. Rows "Name", "Body", "Outfit style", "Outfit color" (labels, "Not saved yet" when empty),
  "Days in a row" (Spec 51), then "Badges": the earned ones only, each with a decorative Lucide icon
  (`CalendarDays` for "7 days in a row", `Flame` for "Lit 10 candles"; empty: "No badges yet."; no pop-up when
  one is earned), then "Unlocked items" (Spec 52: by label; an id this version does
  not know is skipped; empty: "Nothing unlocked yet."). A guest also sees "Sign in to keep your profile on other
  devices." (only when accounts are configured). Loading: "Loading your profile…"; failure or no database:
  "Your profile isn't available right now." Focus returns to the button.
- **Unlockable choices (Spec 52):** a locked `RadioCard` is disabled and has a second line "Earn: <badge
  label>" (part of its accessible name; arrow keys skip it). Used by "Outfit style" in the creator and by
  "Candle style" in the candle modal, which appears only when there is more than one style. With the shipped
  lists nothing is locked and the candle modal has no style group.
- **People panel (Spec 17):** `Users` button in the top-right group. A popover under the buttons
  (bottom sheet under 640 px) listing the hall: name, a "Muted"/"Blocked" text badge and Mute /
  Unmute and Block / Unblock buttons (Block asks once inline) and a Report button. Esc closes it.
  Signed-in players also get "Add friend" on rows they have not blocked (Spec 53).
- **Friends panel (Spec 53):** `UserPlus` button, the same popover and bottom sheet as People (only one of the two
  is open). The button shows the number of waiting requests (also in its accessible name). A guest reads "Sign in to
  add friends." Signed in: "Refresh", then "Requests" (Accept / Decline), "Your friends" ("Hall N" and Join, or "Not
  here"; Remove asks once inline) and "Sent" (Cancel). Focus moves to Close when a row goes away. Results and join
  failures are toasts with the fixed lines in `settings/friendText.ts`. Names are plain text.
- **Report modal (Spec 18):** `ui/modals/ReportModal.tsx`, the shared `Modal` (full-screen sheet under
  640 px, `rounded-3xl` card up to 420 px wide). "Report {name}", five reasons as native radios (44 px
  rows, nothing preselected), a one-line note that a few recent chat messages are sent, Cancel and
  Submit (disabled until a choice, "Sending..." while waiting, a 10 s timeout shows "unavailable"). Success
  closes it with the toast "Thanks. Your report was sent."; "already reported" closes with a kind toast;
  other failures show one fixed message in the modal. Focus returns to the row's Report button.
- **Verse card (Spec 27):** `ui/modals/VerseCard.tsx` (shared `Modal`, `rounded-3xl`, max ~420 px, full-screen sheet under
  640 px). The modal title "Today's verse" is the small label; the verse is `--font-serif` `text-2xl` in a `blockquote`, the
  reference below it in muted sans, then a Close button (the corner X also closes; Esc closes). Loading shows three pulsing
  skeleton lines; failure shows the one fixed line "Today's verse isn't available right now." (`verseText.ts`). Plain text only.
  Opened by the welcome board action ("Read the verse", `ui/hud/verseAction.ts`).
- **Prayer wall modal (Spec 26):** `ui/modals/PrayerWallModal.tsx` (shared `Modal` with `size="wide"`, max ~720 px,
  `rounded-3xl`, full-screen sheet under 640 px). Compose box on top (16 px serif textarea, "N left" counter from 250
  characters, note "Your request is shown without your name.", "Post request" disabled when empty or too short, "Posting…"), then
  Refresh and the list of `PrayerRequestCard`s (`rounded-2xl`, `--font-serif` text, `pre-wrap`, "N prayed", 44 px "I prayed for
  this" button that becomes a pressed, disabled "You prayed" with `aria-pressed`). Your own cards say "Yours", show a
  "Waiting for review" badge when held, and have Delete with an inline "Delete this request?" confirm. "Load more" pages. Loading,
  empty and error states use fixed lines from `prayerText.ts`. Fetched on open and on Refresh, no timer.
- **Candle modal and read card (Spec 25):** `ui/modals/CandleModal.tsx` (shared `Modal`, full-screen sheet
  under 640 px, `rounded-3xl` card up to 420 px): "Light a candle", the slot's number, an optional 16 px
  multi-line intention (counter from 100 of 140 characters), the checkbox "Let other players read it"
  (unchecked), the line "Private: other players can't see it.", Cancel and "Light the candle"
  ("Lighting..."; 10 s timeout shows "unavailable"). One fixed friendly line per failure
  (`ui/modals/candleText.ts`). Focus goes to the field. `CandleReadCard.tsx` shows the owner name and the
  public text as plain text; a free slot's prompt reads "Light a candle", a taken slot with readable text
  "Read the intention", otherwise no prompt. A muted or blocked owner's text is never shown.
  Announcement banner is pinned until dismissed.
- **Loading screen:** `--bg-base` background, game title in `--font-serif` (working title), gold progress bar
  (the width eases over `--motion-base`), a rotating **tip** (tips only: no verse until a source is chosen; `text-inverse`
  at 80 percent, because `--text-muted` on `--bg-base` is only 3.3:1). It fades out over `--motion-slow`.
- **Settings:** modal with tabs: Graphics (preset, then a **Lighting** radio pair Day / Evening from Spec 36: stored on this device only, default Day, smooth 1.5 s change, instant with reduced motion), Audio (built, Spec 28: "Mute all" checkbox, Master, Music and Effects
  Radix sliders 0 to 100 in steps of 5, 44 px high, percent shown, a sample plays after release), Controls
  (Spec 34, `ui/modals/ControlsTab.tsx`: read-only rows Walk W A S D or the arrows, Run Shift, click to walk, drag to look,
  wheel to zoom, Interact E, Chat Enter; key caps are `rounded-lg` `kbd`s read from `inputBindings.ts` through
  `settings/controlLabels.ts`; touch rows come with Spec 35),
  Safety (blocked players: saved name, mode, Unblock/Unmute, works when they are not in the hall).

## Motion

Tokens in `styles/theme.css`: `--motion-fast` 150 ms, `--motion-base` 200 ms (the default of every `transition-*`
utility, set through `--default-transition-duration`), `--motion-slow` 250 ms (loading fade), one easing `--ease-ui`.
Nothing bounces and nothing is faster than 150 ms except focus rings. The toast fades and slides in 8 px
(`.toast-in`). Under `prefers-reduced-motion: reduce` a global rule sets every transition and animation to 0 s
(toasts and skeletons stop moving) and the avatar preview does not spin.

## Z-index scale

One scale in `styles/theme.css`, used as `z-(--z-name)`; no literal number in a component. World-space tags and bubbles
`--z-tags` 5 (drei `zIndexRange` [5, 0]), HUD `--z-hud` 10, prompt `--z-prompt` 20, popovers (people panel, emote
wheel) `--z-popover` 30, modals `--z-modal` 40, toasts `--z-toast` 50, loading screen `--z-loading` 60.

## Tooltips

Icon-only buttons keep `aria-label` plus the native `title`. The Radix Tooltip was not added (it is a new dependency,
and the native one works with hover and is not shown on touch); revisit if a styled tooltip is wanted.

## Icons

Lucide React. Stroke-based icons only, stroke width 2. Sizes: `h-4 w-4`
inline, `h-5 w-5` in buttons, `h-6 w-6` in the action bar and top-right HUD.
Icon-only buttons always have an `aria-label` and a tooltip.

## Mobile controls and responsive rules (Spec 35)

- **Joystick:** floating, 120 px base and 56 px knob, starts where a left thumb touches bare canvas in
  the left half of the screen, gone on release. Dead zone 10 percent; walk below 85 percent
  deflection, run from it. No run button. HUD controls keep their own touches.
- **Camera on touch:** one finger drags to orbit, two fingers pinch to zoom (2 to 10 m), a tap
  (under 10 px and 300 ms) on the ground walks there. The interaction key cap is hidden on touch.
- **Input mode** follows the last real pointer (touch or mouse), so a hybrid laptop works with both.
- **Safe areas:** every fixed HUD element offsets by `--safe-top/right/bottom/left`; the app is
  `100dvh`. The page never scrolls or pulls to refresh (`touch-action` and `overscroll-behavior`);
  page pinch-zoom stays available on inputs and modals.
- **Landscape phones** (height under 480 px, the `short:` variant): the action bar and prompt move to
  the right edge; the avatar creator hides its preview and scrolls inside.
- **Keyboard:** `--keyboard-inset` lifts the chat sheet and pads modals where the browser does not
  resize the layout (iOS); a focused text field scrolls into view. The joystick and game keys are off
  while a field has focus.
