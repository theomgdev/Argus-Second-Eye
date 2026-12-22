import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { readPqConfig } from "../lib/update-signature.mjs";
const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");
const repo = "https://github.com/theomgdev/Argus-Second-Eye";

test("only gated main jobs may sign and publish, with separate credentials", () => {
  const names = readdirSync(new URL("../../.github/workflows/", import.meta.url)).filter(name => /\.ya?ml$/.test(name)).sort();
  assert.deepEqual(names, ["nightly.yml", "second-eye.yml"]);
  for (const name of names) {
    const source = read(".github/workflows/" + name);
    assert.doesNotMatch(source, /write-all|pull_request_target|self-hosted/);
    assert.match(source, /contents: read/);
    for (const [, action] of source.matchAll(/uses:\s*(\S+)/g)) assert.match(action, /@[a-f0-9]{40}$/);
  }
  assert.doesNotMatch(read(".github/workflows/nightly.yml"), /git (merge|push)|actions\/checkout|secrets\.|: write/);
  const [checks, delivery] = read(".github/workflows/second-eye.yml").split(/\n  sign:/);
  const [sign, publish] = delivery.split(/\n  publish:/);
  assert.doesNotMatch(checks, /secrets\.|: write|gh release/);
  for (const job of [sign, publish]) {
    assert.match(job, /github\.repository == 'theomgdev\/Argus-Second-Eye' && github\.ref == 'refs\/heads\/main' && github\.event_name != 'pull_request'/);
  }
  assert.match(sign, /needs: \[scripts, verify, build\]/);
  assert.match(sign, /environment: second-eye-release/);
  assert.equal(sign.match(/secrets\.SECOND_EYE_/g).length, 3);
  assert.doesNotMatch(sign, /: write|gh release|rust-cache/);
  assert.match(sign, /second-eye-assets\.ps1 verify/);
  assert.match(publish, /needs: sign/);
  assert.match(publish, /contents: write/);
  assert.doesNotMatch(publish, /secrets\.|actions\/checkout/);
  assert.match(publish, /gh release create .*--draft/);
  assert.match(publish, /gh release edit .*--draft=false --latest/);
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
