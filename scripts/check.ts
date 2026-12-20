import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { getTrackedPublicFiles } from "./media-utils.ts";
import { animalGroups, categories, chineseNumber, numberPinyin, pictures } from "../src/content.ts";
import {
  LIVE2D_REQUIRED_LAYER_KEYS,
  live2dLayerPaths,
  live2dRigs,
  type Live2DRig,
} from "../src/live2d.ts";
import { englishNumber } from "../src/english.ts";
import { neighborImages } from "../src/neighbors.ts";
import { swipeStep } from "../src/swipe.ts";
import {
  audioTranscript,
  englishAudioTranscript,
  edgeEnglishAudioTranscript,
} from "../src/audio.ts";
import { shuffle } from "../src/shuffle.ts";
import "./check-expansion.ts";
import "./check-foundations.ts";
import "./check-expansion-media.mjs";

assert.equal(pictures.length, 410);
assert.equal(categories.length, 16);
const counts = {
  animals: 60,
  numbers: 30,
  letters: 26,
  pinyin: 50,
  colors: 10,
  shapes: 8,
  family: 7,
  hanzi: 20,
  phrases: 37,
  weather: 29,
  objects: 37,
  fruits: 40,
  transport: 15,
  vegetables: 13,
  food: 16,
  places: 12,
};
const media = JSON.parse(readFileSync("src/media.json", "utf8"));
assert.equal(Object.keys(media.audio).length, 410);
assert.equal(Object.keys(media.transcripts).length, 410);
assert.equal(Object.keys(media.images).length, 820);
assert.equal(Object.keys(media.live2d).length, live2dRigs.length);
const manifest = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
const skipMediaBytes = process.env.ZOO_SKIP_MEDIA_BYTES === "1";
const trackedPublicFiles = skipMediaBytes ? getTrackedPublicFiles() : null;
const publicAssetExists = (relativePath: string) =>
  trackedPublicFiles ? trackedPublicFiles.has(relativePath) : existsSync(relativePath);
assert.equal(manifest.name, "小小动物岛");
assert.equal(manifest.short_name.length, 5);
assert.equal(manifest.display, "standalone");
assert.equal(manifest.start_url, "/");
assert.match(readFileSync("index.html", "utf8"), /<title>小小动物岛<\/title>/);
for (const [file, size] of [
  ["/apple-touch-icon.png", 180],
  ...manifest.icons.map((icon: { src: string; sizes: string }) => [
    icon.src,
    Number(icon.sizes.split("x")[0]),
  ]),
] as [string, number][]) {
  const bytes = readFileSync(`public${file}`);
  assert.equal(bytes.readUInt32BE(16), size);
  assert.equal(bytes.readUInt32BE(20), size);
}
assert.equal(new Set(pictures.map((p) => p.id)).size, pictures.length);
for (const category of categories) {
  const items = pictures.filter((p) => p.category === category.id);
  assert.equal(items.length, counts[category.id]);
  for (const item of items) {
    assert.ok(
      item.name &&
        item.pronunciation &&
        item.description &&
        item.english &&
        item.englishDescription,
    );
    assert.equal(
      englishAudioTranscript(item),
      item.category === "letters" ? item.name : `${item.english}. ${item.englishDescription}`,
    );
    for (const path of [item.image, item.imageLarge]) {
      assert.ok(publicAssetExists(`public${path}`), `Missing ${path}`);
      assert.ok(media.images[path].startsWith(`${path}?v=`));
    }
    for (const language of ["zh", "en"]) {
      const url = media.audio[item.id][language];
      assert.ok(publicAssetExists(`public${url.split("?")[0]}`), `Missing ${url}`);
      assert.equal(
        media.transcripts[item.id][language],
        language === "zh"
          ? audioTranscript(item)
          : url.startsWith("/audio/")
            ? englishAudioTranscript(item)
            : edgeEnglishAudioTranscript(item),
      );
    }
    if (item.imageLarge) {
      assert.ok(publicAssetExists(`public${item.imageLarge}`), `Missing ${item.imageLarge}`);
      assert.notEqual(item.image, item.imageLarge);
    }
  }
}
for (const [value, label] of [
  [1, "一"],
  [10, "十"],
  [11, "十一"],
  [20, "二十"],
  [99, "九十九"],
  [100, "一百"],
] as const) {
  assert.equal(chineseNumber(value), label);
}
function requirePicture(id: string) {
  const found = pictures.find((p) => p.id === id);
  assert.ok(found, `Missing picture ${id}`);
  return found;
}
assert.ok(!pictures.some((p) => p.category === "numbers" && p.value !== undefined && p.value > 30));
assert.ok(publicAssetExists("public/art/hero.webp"));
for (const rig of live2dRigs) {
  requirePicture(rig.id);
  const layerSet = new Set(rig.layers);
  assert.equal(layerSet.size, rig.layers.length, `Duplicate live2d layers in ${rig.id}`);
  for (const requiredKey of LIVE2D_REQUIRED_LAYER_KEYS) {
    assert.ok(
      layerSet.has(requiredKey),
      `Missing required live2d layer ${requiredKey} in ${rig.id}`,
    );
  }
  if (layerSet.has("tail")) assert.ok(rig.pivots.tail, `Missing tail pivot in ${rig.id}`);
  if (layerSet.has("mane")) assert.ok(rig.pivots.mane, `Missing mane pivot in ${rig.id}`);
  if (layerSet.has("ear_l")) assert.ok(rig.pivots.earL, `Missing earL pivot in ${rig.id}`);
  if (layerSet.has("ear_r")) assert.ok(rig.pivots.earR, `Missing earR pivot in ${rig.id}`);
  if (layerSet.has("eye_r_open") || layerSet.has("eye_r_closed")) {
    assert.ok(
      layerSet.has("eye_r_open") && layerSet.has("eye_r_closed") && rig.pivots.eyeR,
      `Incomplete right eye config in ${rig.id}`,
    );
  }
  if (layerSet.has("mouth_closed") || layerSet.has("mouth_open")) {
    assert.ok(rig.pivots.mouth, `Missing mouth pivot in ${rig.id}`);
  }
  if (layerSet.has("front_prop")) {
    assert.ok(rig.pivots.frontProp, `Missing frontProp pivot in ${rig.id}`);
  }
  const paths = live2dLayerPaths(rig);
  assert.equal(Object.keys(paths).length, rig.layers.length);
  assert.equal(Object.keys(media.live2d[rig.id]).length, rig.layers.length);
  for (const [key, path] of Object.entries(paths)) {
    assert.ok(path, `Missing live2d layer path: ${rig.id}/${key}`);
    assert.ok(publicAssetExists(`public${path}`), `Missing ${path}`);
    assert.ok(media.live2d[rig.id][key].startsWith(`${path}?v=`));
  }
}
const sampleOptionalRig: Live2DRig = {
  id: "sample-optional",
  canvasSize: 1024,
  basePath: "/art/live2d/sample-optional",
  layers: [...LIVE2D_REQUIRED_LAYER_KEYS, "front_prop"],
  pivots: {
    body: { x: 512, y: 880 },
    neck: { x: 512, y: 540 },
    eyeL: { x: 450, y: 420 },
    eyeR: { x: 574, y: 420 },
    frontProp: { x: 512, y: 510 },
  },
  frontPropAttach: "head",
  earAmplitude: 1.6,
  tailAmplitude: 1.2,
  eyeCatchlight: false,
  moteOrigin: { x: 512, y: 400 },
};
assert.deepEqual(Object.keys(live2dLayerPaths(sampleOptionalRig)), [
  ...LIVE2D_REQUIRED_LAYER_KEYS,
  "front_prop",
]);
assert.equal(live2dLayerPaths(sampleOptionalRig).mane, undefined);
assert.equal(
  live2dLayerPaths(sampleOptionalRig).front_prop,
  "/art/live2d/sample-optional/front_prop.webp",
);
assert.equal(pictures.filter((p) => p.imageLarge).length, 410);
assert.ok(pictures.every((p) => p.image && p.imageLarge));
assert.equal(swipeStep(-90, 12), 1);
assert.equal(swipeStep(90, 12), -1);
assert.equal(swipeStep(30, 0), 0);
assert.equal(swipeStep(80, 100), 0);
assert.equal(swipeStep(60, 40), 0);
assert.equal(
  audioTranscript(requirePicture("animals-01")),
  "狮子。狮子有一圈蓬松的鬃毛，像戴着小围巾。",
);
assert.equal(
  pictures.find((p) => p.id === "animals-01")?.englishDescription,
  "The lion has a fluffy mane around his neck, like a little scarf.",
);
assert.equal(pictures.filter((p) => p.englishDescription).length, 410);
assert.equal(
  englishAudioTranscript(requirePicture("animals-01")),
  "Lion. The lion has a fluffy mane around his neck, like a little scarf.",
);
assert.equal(englishAudioTranscript(requirePicture("letters-A")), "A");
assert.equal(
  englishAudioTranscript(requirePicture("animals-02")),
  "Panda. The panda has a black and white coat and loves to eat bamboo.",
);
assert.equal(audioTranscript(requirePicture("numbers-30")), "三十");
assert.equal(audioTranscript(requirePicture("letters-A")), "A");
assert.equal(englishNumber(21), "Twenty-one");
assert.equal(englishNumber(100), "One hundred");
assert.equal(numberPinyin(99), "jiǔ shí jiǔ");
assert.equal(numberPinyin(100), "yī bǎi");
const animals = pictures.filter((p) => p.category === "animals");
assert.ok(
  animals.every(
    (picture) => picture.group !== undefined && animalGroups.slice(1).includes(picture.group),
  ),
);
assert.deepEqual(
  animalGroups.slice(1).map((group) => animals.filter((p) => p.group === group).length),
  [18, 13, 16, 9, 4],
);
for (const category of categories) {
  const items = pictures.filter((p) => p.category === category.id);
  assert.deepEqual(
    neighborImages(items, items[0].id),
    [items.length - 1, 1, items.length - 2, 2].map((i) => items[i].imageLarge),
  );
}
assert.deepEqual(neighborImages(animals.slice(0, 1), animals[0].id), []);
assert.deepEqual(neighborImages(animals.slice(0, 2), animals[0].id), [animals[1].imageLarge]);
assert.deepEqual(neighborImages([], "missing"), []);
const numbers = pictures.filter((p) => p.category === "numbers");
assert.deepEqual(
  neighborImages(numbers, "numbers-1"),
  [29, 1, 28, 2].map((i) => numbers[i].imageLarge),
);
const originalRandom = Math.random;
try {
  Math.random = () => 0;
  const source = [1, 2, 3, 4];
  assert.deepEqual(shuffle(source), [2, 3, 4, 1]);
  assert.deepEqual(source, [1, 2, 3, 4]);
  assert.deepEqual(shuffle([]), []);
  assert.deepEqual(shuffle([1]), [1]);
  const shuffled = shuffle(animals);
  assert.equal(new Set(shuffled).size, animals.length);
  assert.deepEqual(new Set(shuffled), new Set(animals));
  assert.deepEqual(
    neighborImages(shuffled, shuffled[0].id),
    [59, 1, 58, 2].map((i) => shuffled[i].imageLarge),
  );
} finally {
  Math.random = originalRandom;
}
console.log("检查通过：16 个分类、410 张内容卡、双语媒体、全部插画和数字读法。");
