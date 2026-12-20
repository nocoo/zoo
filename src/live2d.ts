export const LIVE2D_REQUIRED_LAYER_KEYS = [
  "body",
  "head_clean",
  "eye_l_open",
  "eye_r_open",
  "eye_l_closed",
  "eye_r_closed",
] as const;

export const LIVE2D_OPTIONAL_LAYER_KEYS = [
  "tail",
  "mane",
  "ear_l",
  "ear_r",
  "mouth_closed",
  "mouth_open",
  "front_prop",
] as const;

export const LIVE2D_LAYER_KEYS = [
  "tail",
  "body",
  "mane",
  "ear_l",
  "ear_r",
  "head_clean",
  "eye_l_open",
  "eye_r_open",
  "eye_l_closed",
  "eye_r_closed",
  "mouth_closed",
  "mouth_open",
  "front_prop",
] as const;

export type Live2DRequiredLayerKey = (typeof LIVE2D_REQUIRED_LAYER_KEYS)[number];
export type Live2DOptionalLayerKey = (typeof LIVE2D_OPTIONAL_LAYER_KEYS)[number];
export type Live2DLayerKey = (typeof LIVE2D_LAYER_KEYS)[number];

export type Point = { readonly x: number; readonly y: number };

export type FrontPropAttach = "head" | "body";

export type Live2DPivots = {
  readonly body: Point;
  readonly neck: Point;
  readonly eyeL: Point;
  readonly eyeR: Point;
  readonly tail?: Point;
  readonly mane?: Point;
  readonly earL?: Point;
  readonly earR?: Point;
  readonly mouth?: Point;
  readonly frontProp?: Point;
};

export type Live2DRig = {
  readonly id: string;
  readonly canvasSize: number;
  readonly basePath: string;
  readonly layers: readonly Live2DLayerKey[];
  readonly pivots: Live2DPivots;
  readonly frontPropAttach?: FrontPropAttach;
  readonly earAmplitude?: number;
  readonly tailAmplitude?: number;
  readonly eyeCatchlight?: boolean;
  readonly moteOrigin?: Point;
};

export const live2dRigs: readonly Live2DRig[] = [
  {
    id: "animals-01",
    canvasSize: 1024,
    basePath: "/art/live2d/animals-01",
    layers: [
      "tail",
      "body",
      "mane",
      "ear_l",
      "ear_r",
      "head_clean",
      "eye_l_open",
      "eye_r_open",
      "eye_l_closed",
      "eye_r_closed",
      "mouth_closed",
      "mouth_open",
    ],
    pivots: {
      body: { x: 516, y: 895 },
      tail: { x: 265, y: 835 },
      neck: { x: 562, y: 558 },
      mane: { x: 565, y: 425 },
      earL: { x: 462, y: 315 },
      earR: { x: 705, y: 336 },
      eyeL: { x: 480, y: 414 },
      eyeR: { x: 668, y: 425 },
      mouth: { x: 567.5, y: 478 },
    },
  },
  {
    id: "animals-02",
    canvasSize: 1024,
    basePath: "/art/live2d/animals-02",
    layers: [
      "body",
      "front_prop",
      "ear_l",
      "ear_r",
      "head_clean",
      "eye_l_open",
      "eye_r_open",
      "eye_l_closed",
      "eye_r_closed",
      "mouth_closed",
      "mouth_open",
    ],
    frontPropAttach: "body",
    eyeCatchlight: false,
    pivots: {
      body: { x: 501.5, y: 915 },
      neck: { x: 520, y: 543 },
      earL: { x: 348, y: 270 },
      earR: { x: 654, y: 238 },
      eyeL: { x: 445, y: 384.5 },
      eyeR: { x: 635, y: 367 },
      mouth: { x: 551, y: 448 },
      frontProp: { x: 560, y: 668 },
    },
  },
  {
    id: "animals-03",
    canvasSize: 1024,
    basePath: "/art/live2d/animals-03",
    layers: [
      "tail",
      "body",
      "ear_l",
      "ear_r",
      "head_clean",
      "eye_l_open",
      "eye_r_open",
      "eye_l_closed",
      "eye_r_closed",
      "mouth_closed",
      "mouth_open",
    ],
    earAmplitude: 1.5,
    pivots: {
      body: { x: 499.5, y: 911 },
      tail: { x: 672, y: 799 },
      neck: { x: 499, y: 630 },
      earL: { x: 430, y: 396 },
      earR: { x: 566, y: 396 },
      eyeL: { x: 414.5, y: 522.5 },
      eyeR: { x: 580.5, y: 522 },
      mouth: { x: 498, y: 571 },
    },
  },
  {
    id: "animals-04",
    canvasSize: 1024,
    basePath: "/art/live2d/animals-04",
    layers: [
      "tail",
      "body",
      "ear_l",
      "ear_r",
      "head_clean",
      "front_prop",
      "eye_l_open",
      "eye_r_open",
      "eye_l_closed",
      "eye_r_closed",
    ],
    frontPropAttach: "head",
    earAmplitude: 1.65,
    pivots: {
      body: { x: 565, y: 894 },
      tail: { x: 842, y: 699 },
      neck: { x: 486, y: 566 },
      earL: { x: 278, y: 415 },
      earR: { x: 692, y: 380 },
      eyeL: { x: 375.5, y: 438 },
      eyeR: { x: 605, y: 414 },
      frontProp: { x: 498, y: 465 },
    },
  },
  {
    id: "animals-05",
    canvasSize: 1024,
    basePath: "/art/live2d/animals-05",
    layers: [
      "tail",
      "body",
      "ear_l",
      "ear_r",
      "head_clean",
      "eye_l_open",
      "eye_r_open",
      "eye_l_closed",
      "eye_r_closed",
      "mouth_closed",
      "mouth_open",
    ],
    pivots: {
      body: { x: 563, y: 914 },
      tail: { x: 702, y: 662 },
      neck: { x: 492, y: 374 },
      earL: { x: 397, y: 207 },
      earR: { x: 549, y: 238 },
      eyeL: { x: 376, y: 278 },
      eyeR: { x: 474, y: 303 },
      mouth: { x: 401.5, y: 381 },
    },
  },
];

const rigById = new Map<string, Live2DRig>(live2dRigs.map((rig) => [rig.id, rig]));

export function getLive2DRig(pictureId: string): Live2DRig | undefined {
  return rigById.get(pictureId);
}

export function live2dLayerPaths(rig: Live2DRig): Partial<Record<Live2DLayerKey, string>> {
  const paths: Partial<Record<Live2DLayerKey, string>> = {};
  for (const key of rig.layers) {
    paths[key] = `${rig.basePath}/${key}.webp`;
  }
  return paths;
}
