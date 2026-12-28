import { readFile, rm, writeFile } from "node:fs/promises";

const assetsDir = ".cloudflare/output/v1/workers/default/assets";
const { name, version } = JSON.parse(await readFile("package.json", "utf8"));
await rm(`${assetsDir}/api/live`, { force: true });
await writeFile(`${assetsDir}/live.json`, `${JSON.stringify({ status: "ok", version })}\n`);
console.log(`健康文件已生成：${name} ${version} (/live.json)。`);
