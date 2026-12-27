import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { resetChrome, seedLocal } from "./chrome-fake.js";
import {
  addWatchedPull,
  getAutopilotIds,
  getCache,
  getSettings,
  normalizeRefreshSeconds,
  normalizeRepos,
  normalizeWatchedPulls,
  removeWatchedPulls,
  saveCache,
  saveSettings,
  setAutopilotId,
} from "../lib/storage.js";

beforeEach(() => {
  resetChrome();
});

test("repository settings accept a list or a blob of github urls", () => {
  assert.deepEqual(
    normalizeRepos("https://github.com/acme/web.git\nfoo/bar, , https://GitHub.com/acme/api"),
    ["acme/web", "foo/bar", "acme/api"]
  );
  assert.deepEqual(normalizeRepos([" https://github.com/acme/web.git ", ""]), ["acme/web"]);
  assert.deepEqual(normalizeRepos(null), []);
  assert.deepEqual(
    normalizeWatchedPulls("https://github.com/acme/web/pull/12\nacme/api#4\nacme/api#4"),
    ["acme/web#12", "acme/api#4"]
  );
  assert.equal(normalizeWatchedPulls("not a pull").length, 0);
});

test("saving settings trims the username and deletes a stored token", async () => {
  seedLocal({ token: "secret" });
  await saveSettings({ username: " ada ", repos: "https://github.com/acme/web.git" });
  assert.deepEqual(await getSettings(), {
    username: "ada",
    repos: ["acme/web"],
    watchedPulls: [],
    refreshSeconds: 20,
  });
  assert.equal(normalizeRefreshSeconds(25), 30);
  assert.equal(normalizeRefreshSeconds(5), 20);
  assert.equal(normalizeRefreshSeconds(999), 300);
  assert.equal((await chrome.storage.local.get({})).token, undefined);
});

test("followed pull requests are added from a link and removed by id", async () => {
  assert.equal(await addWatchedPull("not a pull"), "");
  assert.equal(await addWatchedPull("https://github.com/acme/web/pull/12"), "acme/web#12");
  await addWatchedPull("acme/api#4");
  await addWatchedPull("acme/web#12");
  await saveSettings({ username: "ada", repos: "acme/web" });
  assert.deepEqual((await getSettings()).watchedPulls, ["acme/web#12", "acme/api#4"]);
  await removeWatchedPulls(["ACME/web#12"]);
  assert.deepEqual((await getSettings()).watchedPulls, ["acme/api#4"]);
});

test("cache and autopilot ids round-trip through local storage", async () => {
  assert.deepEqual(await getCache(), { cache: null, cacheUpdatedAt: 0 });
  await saveCache({ open: [{ id: "acme/web#1" }], merged: [] });
  const saved = await getCache();
  assert.equal(saved.cache.open[0].id, "acme/web#1");
  assert.equal(saved.cacheUpdatedAt > 0, true);

  assert.deepEqual(await setAutopilotId("acme/web#1", true), { "acme/web#1": true });
  assert.deepEqual(await setAutopilotId("acme/web#1", false), {});
  assert.deepEqual(await getAutopilotIds(), {});
});
