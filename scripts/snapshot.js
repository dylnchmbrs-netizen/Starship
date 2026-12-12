import { writeFile } from "node:fs/promises";
import { loadFlight } from "../server/load.js";

const flight = await loadFlight();
await writeFile(new URL("../src/snapshot.json", import.meta.url), `${JSON.stringify(flight, null, 2)}\n`);
console.log(`Saved ${flight.claims.length} records and ${flight.posts.length} posts.`);
