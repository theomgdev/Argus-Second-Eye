// Prepare an offline update candidate from already signed files. No publication.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";

const root = resolve(import.meta.dirname, "..");
const [source, destination] = process.argv.slice(2);
assert(source && destination, "Usage: node scripts/second-eye-stage.mjs SIGNED_FOLDER NEW_FOLDER");
const json = name => JSON.parse(readFileSync(join(root, name), "utf8"));
const { version } = json("package.json");
assert(/^\d+\.\d+\.\d+$/.test(version), "Stable versions only");
const trust = json("resources/second-eye-trust.json");
assert(trust.pqRequired && trust.pqPubkeys.length && trust.pubkey, "Two signing schemes required");
const repo = "theomgdev/Argus-Second-Eye";
const release = (...args) => execFileSync(process.execPath, ["scripts/release.mjs", ...args], {
  cwd: root, windowsHide: true, encoding: "utf8", maxBuffer: 4 * 1024 * 1024,
  env: { ...process.env, GITHUB_REPOSITORY: repo, GITHUB_SERVER_URL: "https://github.com" },
});
const input = resolve(source);
const output = resolve(destination);
const names = ["x64", "arm64"].map(arch => "Argus-Second-Eye_" + version + "_" + arch + "-setup.exe");
const notes = readdirSync(input).filter(name => /^release-notes(\.[a-z]{2,3}-[A-Z]{2})?\.json$/.test(name));
assert(notes.includes("release-notes.json") && notes.includes("release-notes.en-US.json"), "English and combined notes required");
mkdirSync(output);
const signed = join(output, "signed");
mkdirSync(signed);
for (const name of [...names, ...notes]) {
  const path = join(signed, name);
  for (const suffix of ["", ".sig", ".pqsig"]) {
    writeFileSync(path + suffix, readFileSync(join(input, name + suffix)), { flag: "wx" });
  }
  release("check-signature", version, path, path + ".sig");
}
const assets = join(output, "assets");
const [x64, arm] = names.map(name => join(signed, name));
const args = ["manifest", version, x64, x64 + ".sig", "--arm64", arm, arm + ".sig"];
const combined = join(signed, "release-notes.json");
const legacy = release(...args, combined, combined + ".sig");
const current = release(...args, "--split-notes", signed);
for (const raw of [legacy, current]) {
  const { platforms } = JSON.parse(raw);
  for (const [index, target] of ["windows-x86_64", "windows-aarch64"].entries()) {
    for (const key of [target, target + "-nsis"]) {
      const entry = platforms[key];
      assert.equal(entry.url, "https://github.com/" + repo + "/releases/download/v" + version + "/" + names[index]);
      assert(entry.signature && entry.pqSignature);
    }
  }
}
release("notes-envelopes", version, signed, assets);
for (const name of names) writeFileSync(join(assets, name), readFileSync(join(signed, name)), { flag: "wx" });
writeFileSync(join(assets, "latest.json"), legacy, { flag: "wx" });
writeFileSync(join(assets, "latest-v2.json"), current, { flag: "wx" });
const sums = readdirSync(assets).sort().map(name =>
  createHash("sha256").update(readFileSync(join(assets, name))).digest("hex") + "  " + name);
writeFileSync(join(assets, "SHA256SUMS.txt"), sums.join("\n") + "\n", { flag: "wx" });
console.log(JSON.stringify({ version, assets, published: false }));
