# Church Online (working title)

## Overview

Church Online is a browser-based 3D social space where people visit a
virtual church to pray, reflect and spend time with others. Players create a
simple chibi-style avatar, walk around the church grounds, light candles,
post prayer requests and pray for other people's, sit together in the pews,
and join scheduled services in real time. It is for churchgoers who can't
attend in person, young people and families who enjoy casual 3D social
spaces, and churches that want an online gathering place. It runs in any
modern desktop or mobile browser with nothing to install.

The full plan, with phases and timeline, is in `docs/project-plan.md`.

### Design pillars

1. **Peaceful, not competitive.** No combat and no leaderboards. Progression
   is gentle and optional.
2. **Together.** You can always see other people who are there at the same
   time and interact with them.
3. **Instant and light.** Guest play in one click, a fast first load, and
   graphics presets for weak devices.
4. **Safe.** Moderation, reporting and blocking are core features from the
   first public build.

## Goals

1. A first-time visitor can go from opening the URL to walking in the church
   as a guest in under 30 seconds, with no sign-up.
2. Up to 50 players per room instance see each other move smoothly in real
   time (remote movement interpolated, ≤ 2 KB/s upstream per player).
3. Runs at 60 fps on a mid-range laptop (*Balanced* preset) and 30+ fps on a
   low-end phone (*Super light* preset).
4. Candles and prayer requests persist across sessions and server restarts,
   so the world feels alive even when few people are online.
5. All user-written text (chat, prayer requests, candle intentions) is
   filtered and moderated before other players see it.

## Core User Flow

1. User opens the site and sees a loading screen with progress.
2. Avatar creator modal: pick a body preset, an outfit color and a display
   name, then press "Enter the church". Guests can skip sign-up. Existing
   users can log in.
3. User spawns in the courtyard of a room instance ("Hall 1, Hall 2…") and
   sees other players with name tags.
4. User walks with WASD/arrows (Shift to run), drags the mouse to rotate the
   camera, or clicks the ground to walk there. On mobile: joystick plus touch
   camera.
5. User reads the daily Bible verse on the welcome board.
6. User walks to the candle stand, lights a candle with an optional intention
   (private by default) and sees it glow. Others see it too, for 24 hours.
7. User visits the prayer wall, posts a request and/or presses "I prayed for
   this" on someone else's request.
8. User sits in a pew, uses emotes (pray, kneel, bow, wave) and chats with
   people nearby.
9. (Post-MVP) User sees the countdown on the notice board and joins a
   scheduled service in the nave.
10. User leaves. Next visit, their avatar, candles and streak are remembered.

## Features

### World & Movement

- Church grounds with courtyard/plaza (spawn), nave (main sanctuary), prayer
  chapel, prayer wall and garden. Fellowship hall and bell tower come later.
- Third-person character controller: walk, run, click-to-move, camera orbit,
  zoom and collision with walls
- Mobile controls: virtual joystick and touch camera
- Graphics presets: *Super light / Balanced / Beautiful*, with an
  auto-detected default
- Ambient audio per area, footsteps and volume settings

### Multiplayer & Social

- Real-time presence: see other players move, with name tags
- Room-wide text chat plus speech bubbles above avatars
- Emotes: wave, bow, pray, kneel (in Phase 3); sit comes with seating in Phase 4
- Avatar creator: three body presets (child, man, woman), an eight-color outfit palette and a
  display name. The last choice is remembered on the device (guests) and sent on join.

### Church Interactions

- **Sit:** pews and benches with server-assigned seats
- **Light a candle:** in a free slot on the candle stand, with an optional
  intention (private by default). It expires after 24h.
- **Prayer wall:** post a request (filtered/moderated) and "I prayed for this"
  with a counter shown to the author
- **Daily verse:** shown on the welcome board, rotating by date

### Safety & Moderation

- Profanity filter (English and Vietnamese word lists, server only), message length limits,
  rate limiting and slow mode
- Mute/block players. Blocking also hides the avatars from each other.
- Report a player (stored with a chat excerpt)
- Moderator/admin panel (post-MVP): reports queue, mute/ban, prayer request
  approval, verse and event management

### Accounts & Progression (post-MVP)

- Guest play with a server-issued guest token. Guests can upgrade to a full
  account and keep their data.
- Persistent profile: avatar, unlocked items
- Visit streaks, two badges ("7 days in a row", "Lit 10 candles", shown only to the player), unlockable
  outfits and candle styles
- Friends list and "join friend's hall": between signed-in players only, asked from the People panel and
  accepted by the other side

### Events (post-MVP)

- Scheduled services with a countdown on the notice board
- Service mode in the nave: livestream embed or synced hymn audio
- Server-wide announcement banner

## Scope

### In Scope

- Browser game (desktop + mobile web) built with React Three Fiber and
  Colyseus
- MVP: movement, multiplayer presence, chat, emotes, avatar creator,
  sitting, candles, prayer wall, daily verse, graphics presets, guest play,
  safety tools
- Post-MVP (before public launch): accounts, progression, events/services,
  admin panel
- Original art, characters, UI and music, made by us or properly licensed

### Out of Scope

- Combat, competitive mechanics or pay-to-win items
- Real-money in-game shop (optional donation link only, if at all)
- Native mobile or desktop apps
- User-generated building or level editing
- Copying the assets, characters or look of any existing game
- Voice chat, extra maps, i18n and hosted partner-church rooms (post-launch
  roadmap, not part of the initial release)

## Success Criteria

1. A guest can open the site, create an avatar and walk through every area of
   the church on both desktop and a phone.
2. Five or more browser tabs on two devices see each other moving smoothly,
   and closing a tab removes that avatar for everyone.
3. Two players can chat and emote. Filtered words never appear to other
   players, and a report is stored in the database.
4. A candle lit by one player is visible to others and still there after a
   server restart, and it disappears after 24 hours.
5. A prayer request posted by one player can be prayed for by another, and
   the author sees the updated count.
6. Two players can never occupy the same seat.
7. The game meets the performance budget in `docs/project-plan.md` §6.
8. The server survives a 200-concurrent-user load test.
