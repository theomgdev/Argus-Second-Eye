import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { readPqConfig } from "../lib/update-signature.mjs";
const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");
const repo = "https://github.com/theomgdev/Argus-Second-Eye";

test("active Second Eye workflows keep publishing and signing outside CI", () => {
  const names = readdirSync(new URL("../../.github/workflows/", import.meta.url)).filter(name => /\.ya?ml$/.test(name)).sort();
  assert.deepEqual(names, ["nightly.yml", "second-eye.yml"]);
  for (const name of names) {
    const source = read(".github/workflows/" + name);
    assert.doesNotMatch(source, /secrets\.|: write\b|write-all|pull_request_target|self-hosted|gh release create/);
    assert.match(source, /contents: read/);
    for (const [, action] of source.matchAll(/uses:\s*(\S+)/g)) assert.match(action, /@[a-f0-9]{40}$/);
  }
  assert.doesNotMatch(read(".github/workflows/nightly.yml"), /git (merge|push)|actions\/checkout/);
  assert.match(read(".github/workflows/second-eye.yml"), /github\.event_name != 'pull_request'/);
});

test("fork branding and both trust roots are independent", () => {
  const app = JSON.parse(read("resources/app.json"));
  const trust = JSON.parse(read("resources/second-eye-trust.json"));
  assert.equal(app.homepage, repo);
  assert.equal(app.identifier, "dev.theomgdev.argus.second-eye");
  assert.equal(app.productName, "Argus Second Eye");
  assert.notEqual(trust.pubkey, app.updater.pubkey);
  assert.ok(trust.pubkey.length > 32 && trust.pqRequired);
  assert.ok(readPqConfig(trust).keys.length > 0);
  assert.ok(trust.pqPubkeys.every(key => !app.updater.pqPubkeys.includes(key)));
  assert.ok(read("src-gpui/src/updater.rs").includes(repo + "/releases/download"));
  assert.ok(read("scripts/release.mjs").includes("resources/second-eye-trust.json"));
  assert.ok(read("README.md").includes(repo + "/wiki"));
  assert.ok(read("PRIVACY.md").includes("Share live network endpoints"));
});
