# Church Online — Project Plan

> Working title. Replace with the final name once chosen.

## 1. Vision

A browser-based 3D social space where people visit a virtual church to pray,
reflect and be with others. Players make a simple avatar, walk around a
peaceful church, light candles, leave and pray for prayer requests, sit
together in the pews, and join scheduled services with other visitors in
real time.

It runs in any modern browser on desktop and mobile with nothing to install,
and opens in a few seconds even on low-end devices.

### Design pillars

1. **Peaceful, not competitive.** No combat and no leaderboards for "most
   prayers". Progression stays gentle and optional.
2. **Together.** You can always see and gently interact with other people
   who are there at the same time.
3. **Instant and light.** Guest play in one click and a fast first load, with
   quality presets for weak devices.
4. **Safe.** Chat moderation, reporting and blocking are core features from
   the first public build, not something added later.

### Target audience

- Churchgoers who can't attend in person (distance, illness, travel).
- Young people and families who like casual 3D social spaces.
- Churches and ministries that want an online gathering place for events.

---

## 2. Core gameplay & features

### 2.1 Core loop

```
Arrive → Customize avatar → Walk the church grounds
   → Light a candle / post or pray for a prayer request
   → Sit, pray, chat with others → Join a scheduled service
   → Come back tomorrow (daily verse, streak, new candle)
```

### 2.2 World spaces

| Space | Purpose |
|---|---|
| **Courtyard / plaza** | Spawn point, welcome board, notice board, fountain |
| **Nave (main sanctuary)** | Pews to sit in, altar, services and events |
| **Prayer chapel** | Quiet room with a candle stand and soft ambient music |
| **Prayer wall** | A shared board where people post requests and others "pray for" them |
| **Garden** | Outdoor walking paths and benches for reflection |
| **Fellowship hall** (later) | Social room for casual chat and small groups |
| **Bell tower** (later) | Interactive bell that everyone hears |

### 2.3 Feature list

**MVP (must have for first public release)**

- Avatar creation: body preset, outfit colors, display name
- WASD / arrow keys to move, Shift to run, mouse drag to rotate the camera, click the ground to walk there
- Mobile controls: virtual joystick and touch to rotate the camera
- See other players move in real time, with name tags above them
- Text chat (room-wide), plus speech bubbles above avatars
- Emotes: wave, bow, pray (hands together), kneel, sit
- Sit in pews and on benches (snap to the seat)
- **Light a candle:** pick a candle and add an optional private or public intention. It stays lit for 24h and others can see it.
- **Prayer wall:** post a request (moderated), and others press "I prayed for this" (counter + notification to the author)
- Daily Bible verse on the welcome board
- Graphics settings: *Super light / Balanced / Beautiful*, plus an auto-detect default
- Guest play (no sign-up) with optional account to save progress
- Safety: profanity filter, report player, block/mute player, rate-limited chat

**Post-MVP**

- Scheduled services/events with countdown, synced hymn audio or a livestream embed on a screen in the nave
- Accounts with persistent profiles, friends list and private messages
- Gentle progression: visit streaks, badges, unlockable outfits and candle styles
- Admin/moderator panel (ban, mute, delete prayer requests, schedule events, edit daily verse)
- Multiple languages (i18n)
- Voice chat in specific rooms (e.g. a small-group room)
- Additional maps (cathedral, chapel by the sea, Christmas/Easter seasonal decorations)
- Church "hosting": a real church can get its own branded room for its members

### 2.4 Explicitly out of scope (for now)

- Combat, competitive mechanics or pay-to-win items
- Real-money in-game shop (optional donation link only, if at all)
- Native mobile apps (the browser on mobile is the target)
- User-generated building/levels

---

## 3. Technology stack

| Layer | Technology | Role |
|---|---|---|
| Language | **TypeScript** (strict) | Shared across client, server and shared packages |
| Client build | **Vite** | Dev server, bundling, asset handling |
| UI | **React** + **Tailwind CSS** | All 2D UI: menus, chat, avatar picker, HUD |
| 3D rendering | **Three.js** via **React Three Fiber** + **drei** | Scene, camera, models, lighting, name tags |
| Physics / movement | **@react-three/rapier** + **ecctrl** | Collisions, character controller, walking/running |
| Client state | **Zustand** | Local game/UI state (settings, chat log, selected outfit) |
| Multiplayer server | **Colyseus** (Node.js) | Rooms, player state sync, chat and interaction messages |
| HTTP API | Express (in the same Node process as Colyseus at first) | Auth callbacks, prayer wall REST endpoints, admin |
| Database | **PostgreSQL** + **Prisma** | Users, avatars, candles, prayer requests, reports |
| Cache / scaling (later) | Redis | Colyseus presence/driver when running multiple server instances |
| Auth | Guest tokens first; later **Clerk** or **Supabase Auth** | Optional accounts |
| 3D assets | **Blender** → glTF/GLB, compressed with Draco + KTX2 (`gltf-transform`) | Church, props, avatars |
| Audio | Howler.js or Three.js PositionalAudio | Ambient music, bells, footsteps |
| Voice (later) | LiveKit | Spatial / room voice chat |
| Testing | Vitest (unit), Playwright (end-to-end), Colyseus loadtest | Quality |
| Hosting | Client: Vercel or Netlify. Server: Fly.io, Railway or a VPS (persistent WebSockets). DB: managed Postgres (Neon, Supabase, Railway) | Deployment |

---

## 4. Architecture

### 4.1 High-level overview

```
┌───────────────────────── Browser ─────────────────────────┐
│  React UI (chat, menus, HUD)    Zustand store              │
│            │                       │                      │
│  React Three Fiber scene ── Rapier physics ── ecctrl       │
│            │                                              │
│  Network layer (colyseus.js client)                        │
└────────────┼──────────────────────────────────────────────┘
             │ WebSocket (state sync + messages)
             │ HTTPS (REST: auth, prayer wall, admin)
┌────────────▼──────────────────────────────────────────────┐
│  Node.js server                                            │
│   ├─ Colyseus rooms: ChurchRoom (one instance ≈ 50 players)│
│   ├─ Express REST API                                      │
│   └─ Moderation service (filter, rate limit, reports)      │
└────────────┬──────────────────────────────────────────────┘
             │ Prisma
      ┌──────▼──────┐        ┌──────────────┐
      │ PostgreSQL  │        │ Redis (later)│
      └─────────────┘        └──────────────┘
```

### 4.2 Repository layout (npm workspaces monorepo)

```
ChurchGame/
├─ apps/
│  ├─ client/                 # Vite + React + R3F game client
│  │  ├─ src/
│  │  │  ├─ game/             # 3D: scenes, player, remote players, interactables
│  │  │  ├─ ui/               # 2D React UI: HUD, chat, modals, avatar creator
│  │  │  ├─ net/              # Colyseus client, message handlers, interpolation
│  │  │  ├─ stores/           # Zustand stores
│  │  │  ├─ settings/         # Graphics quality presets, input bindings
│  │  │  └─ main.tsx
│  │  └─ public/assets/       # Compressed .glb models, textures, audio
│  └─ server/                 # Colyseus + Express
│     ├─ src/
│     │  ├─ rooms/            # ChurchRoom and its state schema
│     │  ├─ api/              # REST routes
│     │  ├─ services/         # Moderation, candles, prayer wall, verses
│     │  └─ index.ts
│     └─ prisma/schema.prisma
├─ packages/
│  └─ shared/                 # Shared types, constants, message names, validation (zod)
├─ assets-src/                # Blender source files (not shipped)
├─ docs/                      # This plan and other documentation
└─ context/                   # Spec files for AI-assisted development
```

### 4.3 Networking model

- **Room = one copy of the church.** `ChurchRoom` holds up to ~50 players.
  When it's full, the matchmaker opens a new instance automatically. The UI
  shows these as "Hall 1, Hall 2…" so friends can pick the same one.
- **Movement is client-authoritative with server sanity checks.** Clients send
  position/rotation/animation at ~10–15 Hz. The server rejects impossible
  speeds or out-of-bounds positions. This is enough for a non-competitive
  social game and keeps the server cheap.
- **Remote players are interpolated**, rendered ~100 ms in the past, so motion
  looks smooth.
- **Interactions are server-authoritative.** Lighting candles, sitting in a
  seat, chat and prayer requests are validated and broadcast by the server.

**Room state schema (draft):**

```ts
class Player extends Schema {
  @type("string") id: string;
  @type("string") name: string;
  @type("string") outfitPreset: string;
  @type("string") outfitColor: string;
  @type("number") x: number;  @type("number") y: number;  @type("number") z: number;
  @type("number") rotY: number;
  @type("string") anim: "idle" | "walk" | "run" | "sit" | "pray" | "kneel" | "wave" | "bow";
  @type("string") seatId: string;   // "" when not seated
}

class Candle extends Schema {
  @type("string") id: string;
  @type("string") slotId: string;   // which holder on the candle stand
  @type("string") ownerName: string;
  @type("number") litAt: number;    // expires after 24h
}

class ChurchState extends Schema {
  @type({ map: Player }) players = new MapSchema<Player>();
  @type({ map: Candle }) candles = new MapSchema<Candle>();
  @type({ map: "string" }) seats = new MapSchema<string>(); // seatId -> playerId
}
```

**Messages (client → server):** `move`, `chat`, `emote`, `sit`, `stand`,
`lightCandle`, `report`. Names and payload types live in `packages/shared`
and are validated with zod on the server.

### 4.4 Data model (Prisma draft)

| Model | Key fields |
|---|---|
| `User` | id, authProviderId?, isGuest, displayName, createdAt, role (`user`/`moderator`/`admin`), bannedUntil? |
| `Avatar` | userId, preset, outfitColor, unlockedItems[] |
| `Candle` | id, userId, slotId, intention?, isPublic, litAt, expiresAt |
| `PrayerRequest` | id, userId, text, status (`pending`/`approved`/`rejected`), prayedCount, createdAt |
| `PrayerAck` | requestId, userId, createdAt (unique per user + request) |
| `Report` | id, reporterId, targetUserId, reason, chatExcerpt?, status |
| `DailyVerse` | date, reference, text, language |
| `Event` (post-MVP) | id, title, startsAt, durationMin, streamUrl?, roomId |
| `Visit` (post-MVP) | userId, date, used for streaks |

### 4.5 Invariants

1. Every client → server message is validated (schema + rate limit) before use.
2. Chat and prayer wall text always goes through the moderation filter before it is broadcast or stored.
3. The 3D scene never renders UI text that the user typed without escaping, and React UI never uses `dangerouslySetInnerHTML` with user content.
4. Shared constants and message types live only in `packages/shared`. They are never duplicated in the client or server.
5. Assets shipped to the client are compressed (Draco/KTX2) and within the performance budget (section 6).

---

## 5. Development phases

Rough estimates assume **one developer working part-time to full-time**. Each
phase ends in something you can run and check. Within a phase, build one
small feature at a time (see `context/ai-workflow-rules.md`).

### Phase 0 — Foundations (≈1 week)

**Goal:** an empty monorepo that builds, lints and runs both apps.

- [x] Initialize git and npm workspaces (`apps/client`, `apps/server`, `packages/shared`)
- [x] TypeScript strict config shared across packages
- [x] ESLint + Prettier, `npm run build`, `npm run dev` (runs client + server together)
- [x] Vite + React + Tailwind client with a blank page
- [x] Colyseus server with an empty `ChurchRoom`
- [x] Fill in the files in `context/` (overview, architecture, code standards, UI context) using this plan
- [x] CI (GitHub Actions): install, typecheck, lint, build

**Done when:** `npm run dev` opens the client, and the client connects to the
server and logs "joined room".

### Phase 1 — Single-player prototype (≈2 weeks)

**Goal:** walk around a grey-box church that feels good to move in.

- [x] R3F canvas, lighting, sky, ground
- [x] Grey-box church layout built from simple shapes: courtyard, nave, chapel, garden
- [x] Rapier physics: static colliders for walls and floor
- [x] Character controller (ecctrl): walk, run, jump-free movement, slopes, stairs
- [x] Third-person camera with mouse-drag orbit, zoom, collision with walls
- [x] Click-to-move on the ground
- [x] Placeholder capsule avatar with idle/walk/run animation states
- [x] Graphics quality presets (shadows, pixel ratio, draw distance, post-processing on/off) + FPS meter in dev mode
- [x] Loading screen with progress bar

**Done when:** you can walk through every area at 60 fps on a mid-range
laptop and 30+ fps on the *Super light* preset on a low-end phone.

### Phase 2 — Multiplayer core (≈2 weeks)

**Goal:** several people see each other move in the same church.

- [x] `ChurchRoom` state schema (players) in `packages/shared` + server
- [x] Join flow: enter a name → join or create a room → spawn in the courtyard
- [x] Send local movement at 10–15 Hz. The server validates speed and bounds.
- [x] Remote player rendering with interpolation and animation sync
- [x] Name tags above heads (drei `<Html>` or `<Text>` billboard)
- [x] Handle join/leave, reconnect after a brief disconnect, and room-full → new instance
- [x] Guest identity: server-issued guest token stored in localStorage

**Done when:** 5+ browser tabs (and 2 different devices) can all see each
other walking smoothly, and closing a tab removes that avatar for everyone.

### Phase 3 — Social layer (≈2 weeks)

**Goal:** people can talk and express themselves safely.

- [x] Chat panel (room-wide) + speech bubbles above avatars
- [x] Moderation v1: profanity filter (including Vietnamese and English word lists if both languages are supported), max length, rate limiting, slow mode
- [x] Mute/block a player (client-side hide + server-side filter)
- [x] Report a player (stored in DB with a chat excerpt)
- [x] Emote wheel: wave, bow, pray, kneel
- [x] Avatar creator modal: body presets (e.g. child, man, woman), outfit color palette, display name, preview with rotating model
- [x] Persist avatar choice for guests (localStorage) and send it on join

**Done when:** two players can customize, chat and emote. Bad words are
filtered, and a report shows up in the database.

### Phase 4 — Church interactions (≈3 weeks)

**Goal:** the things that make this a *church*, not just a chat room.

- [x] Interaction system: "press E / tap to interact" prompt when close to an interactable
- [x] **Sit:** pews and benches with seat slots. The server assigns seats so two people can't sit in one.
- [x] **Candle stand:** light a candle in a free slot, add an optional intention, flame + glow effect, expires after 24h, persisted in the DB
- [x] **Prayer wall:** post a request (moderation queue or auto-filter), browse requests, "I prayed for this" button with counter, author sees how many people prayed
- [x] **Daily verse** on the welcome board (seeded list in the DB, rotating by date)
- [x] Ambient audio: background music per area, footsteps, candle crackle, volume settings
- [x] Prisma + PostgreSQL set up, with migrations and seed data

**Done when:** a player can sit with others, light a candle that others see
(and that is still there after a server restart), and post a prayer request
that another player prays for.

### Phase 5 — Art, polish & mobile (≈3–4 weeks)

**Goal:** it looks and feels like a finished game.

- [ ] Final art direction (see section 7): style guide, color palette _(partly: guide and palette written in Spec 29, style decided in Spec 38; in-game palette and evening colors await the user)_
- [x] Model the church and props in Blender. Use baked lighting/lightmaps for the interior. _(built from asset kits instead of Blender, with no lightmap, in Specs 43–47; the user still walks and accepts the church)_
- [x] Rigged chibi-style avatar with animations: idle, walk, run, sit, kneel, pray, wave, bow _(built in Spec 48; bow is a stand-in clip; only walk and sit checked in game)_
- [x] Outfit system (material color swaps + a few mesh variants) _(Spec 32, on the real avatar since Spec 48: Priest, Nun, Everyday; Nun and Everyday not checked in game outside the creator)_
- [x] Asset pipeline: `gltf-transform` script for Draco + KTX2 + texture resizing
- [x] UI design pass: HUD, chat, menus following `context/ui-context.md`
- [x] Mobile: virtual joystick, touch camera, responsive UI, safe-area handling _(built in Spec 35; no real-phone run)_
- [x] Day/evening lighting (optional), particles (candle glow, dust in light beams) _(built in Spec 36; evening colors await the user; effect cost not measured on a phone)_
- [ ] Performance pass against the budget (section 6) _(partly: desktop checks run in Spec 37; real phone, real art and Slow 4G not verified; Spec 42)_

**Done when:** a first-time visitor on a phone can load, customize, walk,
sit and light a candle without help, and the art is consistent everywhere.

### Phase 6 — Accounts & persistence (≈2 weeks)

**Goal:** returning players keep their identity and progress.

- [ ] Auth provider integration (Clerk or Supabase Auth). Upgrade a guest account to a full account while keeping its data.
- [ ] Profile: display name, avatar, unlocked items
- [ ] Visit streak + simple badges ("7 days in a row", "Lit 10 candles")
- [ ] Unlockable outfits and candle styles from badges
- [ ] Friends list + "join friend's hall"

**Done when:** a player can sign up from guest, log in on another device and
see the same avatar, candles and badges.

### Phase 7 — Events, services & admin (≈2–3 weeks)

**Goal:** the community can gather at set times, and moderators can keep it safe.

- [ ] Event model + schedule UI (upcoming services, countdown on the notice board)
- [ ] Service mode in the nave: screen showing a livestream embed or synced hymn audio, with the start time synced from the server
- [ ] Announcements (server-wide banner)
- [ ] Admin/moderator panel (simple React page, role-protected): reports queue, mute/ban, approve/reject prayer requests, manage daily verses and events
- [ ] Audit log of moderator actions

**Done when:** an admin schedules a service, players see a countdown and
gather in the nave, and moderators can handle a report end to end.

### Phase 8 — Launch preparation (≈2 weeks)

**Goal:** public release.

- [ ] Load test: Colyseus loadtest with 50 bots per room, several rooms per server instance
- [ ] Security review: input validation, rate limits, auth on every REST route, no secrets in the client
- [ ] Error tracking (Sentry) + basic analytics (privacy-friendly, e.g. Plausible)
- [ ] Privacy policy and terms. Check age requirements, because children may use it (COPPA/GDPR-K style rules: restricted chat for under-13s, or block them).
- [ ] Production deploy: client CDN, server on Fly.io/Railway, managed Postgres, backups
- [ ] Health checks, auto-restart, uptime monitoring
- [ ] Soft launch with a small church community → collect feedback → fix → public launch

**Done when:** the game is live on a public domain, survives a 200-concurrent-user test,
and moderators are trained.

### Post-launch roadmap

- Voice chat in small-group rooms (LiveKit)
- Seasonal events: Advent/Christmas, Lent/Easter decorations and special services
- More maps and outdoor areas
- Multiple languages
- Hosted rooms for partner churches (custom name, logo, schedule)
- Scaling: Redis presence + multiple Colyseus processes behind a load balancer

### Timeline summary

| Phase | Duration | Cumulative |
|---|---|---|
| 0 Foundations | 1 wk | 1 wk |
| 1 Single-player prototype | 2 wk | 3 wk |
| 2 Multiplayer core | 2 wk | 5 wk |
| 3 Social layer | 2 wk | 7 wk |
| 4 Church interactions | 3 wk | 10 wk |
| 5 Art, polish & mobile | 3–4 wk | ~14 wk |
| 6 Accounts & persistence | 2 wk | ~16 wk |
| 7 Events & admin | 2–3 wk | ~19 wk |
| 8 Launch prep | 2 wk | ~21 wk |

**≈ 5 months to public launch** for one developer. Art (Phase 5) can run in
parallel from Phase 2 if an artist joins or assets are bought, which shortens
the timeline.

---

## 6. Performance budget

| Metric | Target |
|---|---|
| Initial download (before entering the world) | ≤ 15 MB, with the courtyard loaded first and other areas streamed in |
| Time to interactive (4G, mid phone) | ≤ 8 s |
| Frame rate | 60 fps desktop on *Balanced*, 30+ fps low-end mobile on *Super light* |
| Draw calls | ≤ 150 (*Balanced*), ≤ 80 (*Super light*) |
| Triangles on screen | ≤ 300k (*Balanced*), ≤ 100k (*Super light*) |
| Avatar | ≤ 5k triangles, 1 material, 512² texture atlas |
| Network | ≤ 2 KB/s per player upstream |
| Server | 1 small instance (1 vCPU / 1 GB) handles ≥ 4 rooms × 50 players |

Techniques: instancing for repeated props (pews, lanterns, trees), baked
lighting, LODs, frustum culling, a texture atlas, hiding remote avatars beyond
a distance, and lower update rates for far-away players.

---

## 7. Art & audio direction

- **Style:** soft, warm, stylized low-poly with cute chibi-proportioned
  avatars. The original church design should be welcoming, not gloomy: warm
  wood, white stone, stained-glass light shafts, candlelight.
- **Palette:** warm creams, golds and soft blues for stained glass, with
  greenery outside.
- **Originality:** all models, characters, UI and music must be our own, made
  for this game or properly licensed (CC0 / purchased). Do not copy assets
  or the look of existing games.
- **Audio:** soft instrumental hymns (public-domain melodies, newly recorded or
  licensed performances), ambient birds in the garden, reverb inside the nave,
  bell sounds.
- **Asset sources to consider:** self-made in Blender, Kenney / Quaternius
  (CC0), Sketchfab (check licenses), Mixamo for animations.

---

## 8. Safety & moderation plan

A public social space for a faith community needs to be safe and respectful.

| Risk | Mitigation |
|---|---|
| Abusive chat | Word filter, rate limit, slow mode, mute/block, report, moderator bans |
| Spam / bots | Rate limits per IP and per user, guest token required, CAPTCHA on account creation if needed |
| Inappropriate prayer requests | Filter + moderation queue before they go public. Authors can delete their own. |
| Children's safety | Age gate. Restricted chat (preset phrases only) for under-13 accounts or guests if required. No private messages for guests. |
| Harassment by following | Block also hides the avatar from each other. Option to sit in a "quiet" instance. |
| Privacy | Candle intentions are private by default. No real names required. Minimal data stored. |

---

## 9. Testing strategy

- **Unit (Vitest):** shared validation, moderation filter, candle expiry,
  seat assignment logic.
- **Server room tests:** `@colyseus/testing` for join/leave, message validation,
  state sync.
- **End-to-end (Playwright):** two browser contexts join → see each other →
  chat → light candle.
- **Load tests:** `@colyseus/loadtest` with bot clients walking randomly and chatting.
- **Manual device matrix:** Chrome/Edge/Firefox/Safari on desktop, Android
  Chrome, iOS Safari, including one low-end Android phone.

---

## 10. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Art takes much longer than code | Delays launch | Grey-box first, use CC0 assets, buy an avatar base, hire an artist for key pieces |
| Poor performance on mobile | Players leave | Budget from Phase 1, quality presets, test on a low-end device every phase |
| Empty world (few players online at once) | Feels lonely | Scheduled events to concentrate players, persistent candles/prayer wall so the world feels alive even alone, merge instances when they get small |
| Moderation load | Unsafe space | Automate filters first, recruit volunteer moderators from partner churches |
| Scope creep | Never ships | MVP list is fixed. Everything else goes to the post-launch roadmap. |

---

## 11. Open questions

- [ ] Final name and branding?
- [ ] Denomination: non-denominational/ecumenical, or aimed at one tradition (Catholic, Protestant…)? This affects the church design, rituals and content.
- [ ] Languages at launch: English only, Vietnamese only, or both?
- [ ] Minimum age, and whether guests can use free-text chat
- [ ] Livestream source for services: embed YouTube, or self-hosted?
- [ ] Monetization: none, donations only, or cosmetic supporter items?
- [ ] Will partner churches be involved from the beginning (testers, moderators, content)?

---

## 12. Immediate next steps

1. Answer the open questions above (at least denomination, languages and age policy).
2. Fill in the `context/` spec files from this plan.
3. Start **Phase 0**: scaffold the monorepo and get client ↔ server "joined room" working.
