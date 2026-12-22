import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { pqFixture, pqSign } from "./pq-test-key.mjs";
import { releaseFixture } from "./release-fixture.mjs";

test("offline staging pins fork assets and rejects changed bytes or missing signatures", async t => {
  const f = await releaseFixture(t);
  await f.configure({ pqRequired: true, pqPubkeys: [pqFixture.publicKey] });
  const stage = "scripts/second-eye-stage.mjs";
  copyFileSync(join(import.meta.dirname, "../../", stage), join(f.root, stage));
  const version = "1.2.3";
  writeFileSync(join(f.root, "package.json"), JSON.stringify({ version }));
  f.run("release-notes", version, "input");
  const input = join(f.root, "input");
  const x64 = "Argus-Second-Eye_1.2.3_x64-setup.exe";
  for (const arch of ["x64", "arm64"]) writeFileSync(join(input, x64.replace("x64", arch)), "fixture " + arch);
  for (const file of readdirSync(input)) {
    const body = readFileSync(join(input, file));
    const kind = file.endsWith(".json") ? "release-notes" : file === x64 ? "windows-x86_64-installer" : "windows-aarch64-installer";
    writeFileSync(join(input, file + ".sig"), f.minisign(body, version));
    writeFileSync(join(input, file + ".pqsig"), pqSign(kind, version, body));
  }
  const run = dir => execFileSync(process.execPath, [stage, "input", dir], {
    cwd: f.root, stdio: "pipe", windowsHide: true, env: { ...process.env, GITHUB_REPOSITORY: "fixture/argus" },
  });
  assert.equal(JSON.parse(run("good")).published, false);
  const manifest = JSON.parse(readFileSync(join(f.root, "good/assets/latest-v2.json")));
  assert.equal(manifest.platforms["windows-x86_64"].url,
    "https://github.com/theomgdev/Argus-Second-Eye/releases/download/v1.2.3/" + x64);
  assert.ok(existsSync(join(f.root, "good/assets/release-notes.en-US.json")));
  const path = join(input, x64);
  writeFileSync(path, "changed");
  assert.throws(() => run("tamper"));
  assert(!existsSync(join(f.root, "tamper/assets")));
  writeFileSync(path, "fixture x64");
  writeFileSync(path + ".pqsig", "");
  assert.throws(() => run("unsigned"));
  assert(!existsSync(join(f.root, "unsigned/assets")));
});
