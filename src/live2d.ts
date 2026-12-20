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
] as const;

export type Live2DLayerKey = (typeof LIVE2D_LAYER_KEYS)[number];

export type Point = { readonly x: number; readonly y: number };

export type Live2DRig = {
  readonly id: string;
  readonly canvasSize: number;
  readonly basePath: string;
  readonly layers: readonly Live2DLayerKey[];
  readonly pivots: {
    readonly body: Point;
    readonly tail: Point;
    readonly neck: Point;
    readonly mane: Point;
    readonly earL: Point;
    readonly earR: Point;
    readonly eyeL: Point;
    readonly eyeR: Point;
    readonly mouth: Point;
  };
};

export const live2dRigs: readonly Live2DRig[] = [
  {
    id: "animals-01",
    canvasSize: 1024,
    basePath: "/art/live2d/animals-01",
    layers: LIVE2D_LAYER_KEYS,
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
];

const rigById = new Map<string, Live2DRig>(live2dRigs.map((rig) => [rig.id, rig]));

export function getLive2DRig(pictureId: string): Live2DRig | undefined {
  return rigById.get(pictureId);
}

export function live2dLayerPaths(rig: Live2DRig): Record<Live2DLayerKey, string> {
  return {
    tail: `${rig.basePath}/tail.webp`,
    body: `${rig.basePath}/body.webp`,
    mane: `${rig.basePath}/mane.webp`,
    ear_l: `${rig.basePath}/ear_l.webp`,
    ear_r: `${rig.basePath}/ear_r.webp`,
    head_clean: `${rig.basePath}/head_clean.webp`,
    eye_l_open: `${rig.basePath}/eye_l_open.webp`,
    eye_r_open: `${rig.basePath}/eye_r_open.webp`,
    eye_l_closed: `${rig.basePath}/eye_l_closed.webp`,
    eye_r_closed: `${rig.basePath}/eye_r_closed.webp`,
    mouth_closed: `${rig.basePath}/mouth_closed.webp`,
    mouth_open: `${rig.basePath}/mouth_open.webp`,
  };
}
