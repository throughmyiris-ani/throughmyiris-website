// Fresh copy of the seeded demo store for each test run.
import { cp, rm } from "node:fs/promises";
// Pages Next regenerated on another data store would otherwise be served stale to this one.
await rm(".next/server/route-cache", { recursive: true, force: true });
await rm(".test-data", { recursive: true, force: true });
await cp(".data", ".test-data", { recursive: true });
console.log("Test data ready.");
