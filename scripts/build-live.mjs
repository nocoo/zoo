import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const assetsDir = ".cloudflare/output/v1/workers/default/assets";
const { name, version } = JSON.parse(await readFile("package.json", "utf8"));
const revision = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
await mkdir(`${assetsDir}/api`, { recursive: true });
await writeFile(
  `${assetsDir}/api/live`,
  `${JSON.stringify({ status: "ok", name, version, revision })}\n`,
);
await writeFile(`${assetsDir}/live.json`, `${JSON.stringify({ status: "ok", version })}\n`);
console.log(`健康文件已生成：${name} ${version} (${revision.slice(0, 7)})。`);
