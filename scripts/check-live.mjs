import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { access, readFile } from "node:fs/promises";

const assetsDir = ".cloudflare/output/v1/workers/default/assets";
let hasLegacyAsset = true;
try {
  await access(`${assetsDir}/api/live`);
} catch {
  hasLegacyAsset = false;
}
assert.equal(hasLegacyAsset, false, "Legacy static api/live artifact must not be emitted");

const liveJsonRaw = await readFile(`${assetsDir}/live.json`, "utf8");
const expectedLiveJson = JSON.parse(liveJsonRaw);
const headersText = await readFile(`${assetsDir}/_headers`, "utf8");
const redirectsText = await readFile(`${assetsDir}/_redirects`, "utf8");
const { version } = JSON.parse(await readFile("package.json", "utf8"));
assert.ok(Buffer.byteLength(liveJsonRaw, "utf8") <= 4096);
assert.deepEqual(expectedLiveJson, { status: "ok", version });
assert.match(
  headersText,
  /\/live\.json\n\s+Content-Type: application\/json; charset=utf-8\n\s+Cache-Control: no-store\n\s+X-Robots-Tag: noindex/,
);
assert.ok(!headersText.includes("/api/live"));
assert.match(redirectsText, /^\/api\/live\s+\/live\.json\s+301$/m);

const server = spawn(
  process.execPath,
  ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", "0"],
  {
    env: { ...process.env, NO_COLOR: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
let output = "";
server.stdout.on("data", (chunk) => {
  output += chunk;
});
server.stderr.on("data", (chunk) => {
  output += chunk;
});
try {
  const deadline = Date.now() + 30_000;
  let match = null;
  while (!match) {
    assert.equal(server.exitCode, null, output);
    assert.ok(Date.now() < deadline, `Local Worker did not start: ${output}`);
    match = output.match(/Local:\s+(http:\/\/127\.0\.0\.1:\d+)/);
    if (!match) await new Promise((resolve) => setTimeout(resolve, 100));
  }
  const origin = match[1];
  const liveJson = await fetch(`${origin}/live.json`, {
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(liveJson.status, 200);
  assert.match(
    liveJson.headers.get("content-type") ?? "",
    /^application\/json\s*;\s*charset=utf-8$/i,
  );
  assert.match(liveJson.headers.get("cache-control") ?? "", /\bno-store\b/i);
  assert.match(liveJson.headers.get("x-robots-tag") ?? "", /\bnoindex\b/i);
  assert.deepEqual(await liveJson.json(), expectedLiveJson);

  const head = await fetch(`${origin}/live.json`, {
    method: "HEAD",
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(head.status, 200);
  assert.match(head.headers.get("cache-control") ?? "", /\bno-store\b/i);
  assert.equal(await head.text(), "");

  const legacy = await fetch(`${origin}/api/live`, {
    redirect: "manual",
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(legacy.status, 301);
  assert.match(legacy.headers.get("location") ?? "", /^(\/|https?:\/\/[^/]+\/)live\.json$/);
  console.log("本地 Worker 健康检查通过：/live.json 匹配版本、头与禁止缓存，/api/live 返回 301。");
} finally {
  if (server.exitCode === null) {
    const exited = once(server, "exit");
    server.kill("SIGTERM");
    await exited;
  }
}
