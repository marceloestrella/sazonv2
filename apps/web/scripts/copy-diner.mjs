// Copies the guest table app's build (apps/diner/dist) into public/mesa, so
// this server hosts it at /mesa/ on the same origin as the back office (see
// the /mesa rewrites in next.config.ts). Run as part of `build`; turbo builds
// the diner first because it is a dev dependency of this app.
import { cpSync, existsSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "..", "..", "diner", "dist");
const target = join(here, "..", "public", "mesa");

if (!existsSync(join(source, "index.html"))) {
  console.warn(
    "[copy-diner] apps/diner/dist not found - build it first (pnpm --filter @nodedr-restaurant/diner build). /mesa will 404.",
  );
  process.exit(0);
}
rmSync(target, { recursive: true, force: true });
cpSync(source, target, { recursive: true });
console.log("[copy-diner] guest app copied to public/mesa");
