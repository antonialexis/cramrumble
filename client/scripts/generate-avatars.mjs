// Regenerates the static avatar SVGs used on the landing page.
// Run from /client: node scripts/generate-avatars.mjs
import { writeFileSync } from "node:fs"
import { createAvatar } from "@dicebear/core"
import { notionists } from "@dicebear/collection"

const NAMES = ["Ava", "Marco", "Priya", "Jun", "Noor", "Leo"]

for (const name of NAMES) {
  const svg = createAvatar(notionists, { seed: name }).toString()
  writeFileSync(new URL(`../src/assets/avatars/${name.toLowerCase()}.svg`, import.meta.url), svg)
}
console.log(`Wrote ${NAMES.length} avatars`)
