// Race check for Spec 23: many clients send `sit` for one pew at the same moment. The seat
// service must never put two players in one seat. Run it with `npm run stress:seats --workspace
// apps/server`. It starts its own in-process server (port 2596), so nothing else needs to run.
//
// Usage: tsx src/scripts/seatStress.ts [runs=100] [clientCounts=20,50]
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ColyseusTestServer } from "@colyseus/testing";
import { MESSAGE, ROOM_NAME, seatsOfFurniture } from "@church/shared";
import { config } from "../config";
import { ChurchRoom } from "../rooms/ChurchRoom";
import { issueGuestToken } from "../services/guestToken";

const PORT = 2596;
const PEW = "pew:nave-L1";
const runs = Number(process.argv[2] ?? 100);
const counts = (process.argv[3] ?? "20,50").split(",").map(Number);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const server = new Server({ transport: new WebSocketTransport() });
server.define(ROOM_NAME, ChurchRoom);
await server.listen(PORT);
const colyseus = new ColyseusTestServer(server);

const seats = seatsOfFurniture(PEW);
let failures = 0;

for (const count of counts) {
  let duplicates = 0;
  let wrongTotals = 0;
  for (let run = 0; run < runs; run++) {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    const rejected = { count: 0 };
    const clients = [];
    for (let i = 0; i < count; i++) {
      const client = await colyseus.connectTo(room, {
        token: issueGuestToken(config.GUEST_TOKEN_SECRET).token,
        name: `Guest${i}`,
      });
      client.onMessage(MESSAGE.positionCorrection, () => undefined); // not needed here
      client.onMessage(MESSAGE.sitRejected, () => {
        rejected.count += 1;
      });
      // Everyone stands in front of the same seat, as if their moves had been accepted there.
      const player = room.state.players.get(client.sessionId)!;
      player.x = seats[2]!.x;
      player.z = seats[2]!.z - 1;
      (room as unknown as { accepted: Map<string, object> }).accepted.set(client.sessionId, {
        x: player.x,
        y: 0,
        z: player.z,
        rotY: 0,
        at: Date.now() - 1000,
      });
      clients.push(client);
    }
    for (const client of clients) client.send(MESSAGE.sit, { furnitureId: PEW });
    // Wait until every client has been answered (seated or refused), then look.
    const expectedRefused = count - seats.length;
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline && rejected.count < expectedRefused) await sleep(10);
    await sleep(20);

    const owners = new Map<string, string>();
    room.state.seats.forEach((owner, seatId) => {
      if (owners.has(owner)) duplicates += 1; // one player in two seats
      owners.set(owner, seatId);
      if (room.state.players.get(owner)?.seatId !== seatId) duplicates += 1; // map and player disagree
    });
    const held = new Set<string>();
    room.state.players.forEach((player) => {
      if (player.seatId === "") return;
      if (held.has(player.seatId)) duplicates += 1; // one seat, two players
      held.add(player.seatId);
    });
    if (room.state.seats.size !== seats.length || rejected.count !== expectedRefused)
      wrongTotals += 1;
    await Promise.all(clients.map((client) => client.leave().catch(() => undefined)));
    await room.disconnect();
  }
  console.log(
    `${count} clients x ${runs} runs: duplicate seats = ${duplicates}, runs with a wrong seated/refused total = ${wrongTotals}`,
  );
  if (duplicates > 0 || wrongTotals > 0) failures += 1;
}

await colyseus.shutdown();
process.exit(failures > 0 ? 1 : 0);
