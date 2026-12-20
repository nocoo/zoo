import { useEffect, useRef, useState } from "react";
import type { Live2DLayerKey, Live2DRig, Point } from "./live2d";
import media from "./media.json";

type Spring = { x: number; v: number };
type Mote = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  color: string;
};
type ActionKind =
  "happyGiggle" | "playfulRoar" | "earWiggle" | "tailSwish" | "shyNod" | "curiousTilt";

const ACTIONS: readonly ActionKind[] = [
  "happyGiggle",
  "playfulRoar",
  "earWiggle",
  "tailSwish",
  "shyNod",
  "curiousTilt",
];

const MOTE_COLORS = ["#f2a65a", "#e87a5d", "#f6d365", "#7ec4cf"];
const spriteCache = new Map<string, Promise<HTMLImageElement>>();

function loadSprite(url: string): Promise<HTMLImageElement> {
  const cached = spriteCache.get(url);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => {
      spriteCache.delete(url);
      reject(new Error(`Failed to load ${url}`));
    };
    img.src = url;
  });
  spriteCache.set(url, promise);
  return promise;
}

function makeSpring(x = 0): Spring {
  return { x, v: 0 };
}

function stepSpring(s: Spring, target: number, stiffness: number, damping: number, dt: number) {
  const force = (target - s.x) * stiffness - s.v * damping;
  s.v += force * dt;
  s.x += s.v * dt;
  return s.x;
}

function resolveMoteOrigin(rig: Live2DRig): Point {
  if (rig.moteOrigin) return rig.moteOrigin;
  if (rig.pivots.mane) return rig.pivots.mane;
  if (rig.pivots.eyeR) {
    return {
      x: (rig.pivots.eyeL.x + rig.pivots.eyeR.x) / 2,
      y: (rig.pivots.eyeL.y + rig.pivots.eyeR.y) / 2,
    };
  }
  return rig.pivots.eyeL;
}

type LoadedSprites = Partial<Record<Live2DLayerKey, HTMLImageElement>>;

export function Live2DStage({
  rig,
  actionTrigger,
  speaking,
}: {
  rig: Live2DRig;
  actionTrigger: number;
  speaking: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const speakingRef = useRef(speaking);
  speakingRef.current = speaking;

  const animRef = useRef({
    headX: makeSpring(0),
    headY: makeSpring(0),
    headZ: makeSpring(0),
    maneLagX: makeSpring(0),
    maneLagY: makeSpring(0),
    maneLagRot: makeSpring(0),
    earLRot: makeSpring(0),
    earRRot: makeSpring(0),
    tailRot: makeSpring(0),
    propRot: makeSpring(0),
    bodySquish: makeSpring(0),
    mouthOpen: makeSpring(0),
    blinkVal: 0,
    blinkElapsed: -1,
    nextBlinkAt: 1.8,
    pointerActive: false,
    pointerX: 0,
    pointerY: 0,
    action: null as { kind: ActionKind; remaining: number; duration: number; dir: number } | null,
    lastAction: null as ActionKind | null,
    motes: [] as Mote[],
  });

  useEffect(() => {
    if (actionTrigger === 0) return;
    const st = animRef.current;
    const pool = ACTIONS.filter((a) => a !== st.lastAction);
    const kind = pool[Math.floor(Math.random() * pool.length)] ?? "happyGiggle";
    st.lastAction = kind;
    const dir = Math.random() < 0.5 ? -1 : 1;
    const moteOrigin = resolveMoteOrigin(rig);
    const frontPropAttach = rig.frontPropAttach ?? "head";

    const spawn = (cx: number, cy: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
        const spd = 45 + Math.random() * 80;
        st.motes.push({
          x: cx + (Math.random() - 0.5) * 64,
          y: cy + (Math.random() - 0.5) * 36,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 28,
          r: 5 + Math.random() * 6,
          life: 1,
          color: MOTE_COLORS[i % MOTE_COLORS.length],
        });
      }
    };

    switch (kind) {
      case "happyGiggle":
        st.action = { kind, remaining: 1.5, duration: 1.5, dir };
        st.bodySquish.v += 3.2;
        st.earLRot.v -= 5.2;
        st.earRRot.v += 5.2;
        st.tailRot.v += 9.5;
        st.propRot.v += frontPropAttach === "body" ? 4.2 * dir : -3.4;
        spawn(moteOrigin.x, moteOrigin.y - 40, 7);
        break;
      case "playfulRoar": {
        st.action = { kind, remaining: 1.35, duration: 1.35, dir };
        st.bodySquish.v += 3.8;
        st.maneLagRot.v += 2.6 * dir;
        st.earLRot.v -= 6.5;
        st.earRRot.v += 6.5;
        st.tailRot.v += 11.5;
        st.propRot.v -= frontPropAttach === "body" ? 4.8 : 4.5;
        const roarOrigin = rig.pivots.mouth ?? rig.pivots.frontProp ?? moteOrigin;
        spawn(roarOrigin.x, roarOrigin.y - 10, 9);
        break;
      }
      case "earWiggle":
        st.action = { kind, remaining: 1.15, duration: 1.15, dir };
        st.earLRot.v -= 9.5;
        st.earRRot.v += 9.5;
        st.headZ.v += 1.8 * dir;
        st.propRot.v += frontPropAttach === "body" ? 3.2 * dir : -2.2 * dir;
        st.blinkElapsed = 0;
        break;
      case "tailSwish":
        st.action = { kind, remaining: 1.4, duration: 1.4, dir };
        st.tailRot.v += 14.5 * dir;
        st.bodySquish.v += 2.0;
        st.propRot.v += frontPropAttach === "body" ? 6.2 * dir : -3.6 * dir;
        if (rig.pivots.tail) {
          const tailSide = rig.pivots.tail.x < rig.pivots.body.x ? -1 : 1;
          spawn(rig.pivots.tail.x + 45 * tailSide, rig.pivots.tail.y - 190, 6);
        } else if (rig.pivots.frontProp) {
          spawn(rig.pivots.frontProp.x, rig.pivots.frontProp.y - 50, 6);
        } else {
          spawn(moteOrigin.x, moteOrigin.y - 40, 6);
        }
        break;
      case "shyNod":
        st.action = { kind, remaining: 1.25, duration: 1.25, dir };
        st.headY.v += 3.2;
        st.earLRot.v += 4.2;
        st.earRRot.v -= 4.2;
        st.propRot.v += frontPropAttach === "body" ? -2.4 : 2.0;
        st.blinkElapsed = 0;
        break;
      case "curiousTilt":
        st.action = { kind, remaining: 1.45, duration: 1.45, dir };
        st.headZ.v += 3.5 * dir;
        st.maneLagRot.v -= 2.2 * dir;
        st.earLRot.v -= 4.0 * dir;
        st.earRRot.v -= 4.0 * dir;
        st.propRot.v += frontPropAttach === "body" ? 3.0 * dir : -2.2 * dir;
        break;
    }
  }, [actionTrigger, rig]);

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;
    const live2dMap = (media as { live2d?: Record<string, Record<string, string>> }).live2d;
    const urls = live2dMap?.[rig.id];
    if (!urls) return;
    if (rig.layers.some((key) => !urls[key])) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const st = animRef.current;

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      st.pointerActive = Math.abs(nx) <= 1.25 && Math.abs(ny) <= 1.25;
      if (st.pointerActive) {
        st.pointerX = Math.max(-1, Math.min(1, nx));
        st.pointerY = Math.max(-1, Math.min(1, ny));
      }
    };
    const onPointerLeave = () => {
      st.pointerActive = false;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave);

    Promise.all(rig.layers.map(async (key) => [key, await loadSprite(urls[key])] as const))
      .then((entries) => {
        if (cancelled) return;
        const sprites = Object.fromEntries(entries) as LoadedSprites;
        const bodySprite = sprites.body;
        const headCleanSprite = sprites.head_clean;
        const eyeLOpenSprite = sprites.eye_l_open;
        const eyeROpenSprite = sprites.eye_r_open;
        const eyeLClosedSprite = sprites.eye_l_closed;
        const eyeRClosedSprite = sprites.eye_r_closed;
        if (!bodySprite || !headCleanSprite || !eyeLOpenSprite || !eyeLClosedSprite) {
          return;
        }
        setReady(true);

        const frontPropAttach = rig.frontPropAttach ?? "head";
        const earAttach = rig.earAttach ?? "head";
        const earAmp = rig.earAmplitude ?? 1;
        const tailAmp = rig.tailAmplitude ?? 1;
        const showCatchlight = rig.eyeCatchlight !== false;

        let lastTs = performance.now();
        const startTs = lastTs;
        st.nextBlinkAt = 1.6 + Math.random() * 1.4;

        const frame = (now: number) => {
          if (cancelled) return;
          const dt = Math.min(0.05, (now - lastTs) / 1000);
          lastTs = now;
          const t = (now - startTs) / 1000;

          const canvas = canvasRef.current;
          const ctx = canvas?.getContext("2d");
          if (canvas && ctx) {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const targetW = Math.max(1, Math.round(canvas.clientWidth * dpr));
            const targetH = Math.max(1, Math.round(canvas.clientHeight * dpr));
            if (canvas.width !== targetW || canvas.height !== targetH) {
              canvas.width = targetW;
              canvas.height = targetH;
            }

            const motionScale = reducedMotion ? 0.25 : 1;
            let targetX = 0;
            let targetY = 0;
            let targetZ = 0;
            let targetMouth = 0;
            let actionBlink = 0;
            let tailExtra = 0;
            let earLExtra = 0;
            let earRExtra = 0;
            let roarFluff = 0;
            let propTarget = 0;
            let propExtra = 0;
            let propOffsetY = 0;
            let propStretch = 0;

            if (st.pointerActive && !reducedMotion) {
              targetX += st.pointerX * 0.72;
              targetY += st.pointerY * 0.58;
              targetZ += st.pointerX * 0.26;
            } else {
              targetX += (Math.sin(t * 0.75) * 0.36 + Math.sin(t * 1.85) * 0.08) * motionScale;
              targetY += Math.sin(t * 0.55 + 1.1) * 0.22 * motionScale;
              targetZ += Math.sin(t * 0.92 + 0.4) * 0.26 * motionScale;
            }

            const isSpeaking = speakingRef.current;
            if (isSpeaking) {
              const speechWave =
                0.42 +
                0.34 * Math.sin(t * 14.5) +
                0.24 * Math.sin(t * 23.1 + 0.7) +
                0.15 * Math.sin(t * 7.3);
              const clampedWave = Math.max(0.08, Math.min(0.95, speechWave));
              targetMouth = clampedWave;
              targetY += Math.sin(t * 6.2) * 0.14 * motionScale;
              targetZ += Math.sin(t * 2.8) * 0.18 * motionScale;
              if (frontPropAttach === "body") {
                propExtra += (Math.sin(t * 11.5) * 0.065 + Math.sin(t * 5.8) * 0.03) * motionScale;
                propOffsetY -= Math.abs(Math.sin(t * 7.5)) * 4 * motionScale;
              } else {
                propTarget -= (0.04 + clampedWave * 0.11) * motionScale;
                propOffsetY -= clampedWave * 3 * motionScale;
                propStretch = clampedWave * 0.04 * motionScale;
              }
            }

            if (st.action) {
              st.action.remaining = Math.max(0, st.action.remaining - dt);
              const p = 1 - st.action.remaining / st.action.duration;
              const env = Math.sin(p * Math.PI);
              const dir = st.action.dir;

              switch (st.action.kind) {
                case "happyGiggle":
                  actionBlink = Math.min(1, env * 1.45);
                  targetMouth = Math.max(targetMouth, 0.52 * env + 0.16 * Math.sin(t * 22) * env);
                  targetZ += Math.sin(t * 10) * 0.24 * env;
                  tailExtra += Math.sin(t * 18) * 0.35 * env;
                  if (frontPropAttach === "body") {
                    propExtra += Math.sin(t * 17) * 0.085 * env;
                  } else {
                    propExtra += (-0.1 + Math.sin(t * 16) * 0.055) * env;
                  }
                  break;
                case "playfulRoar":
                  targetY -= 0.32 * env;
                  targetMouth = Math.max(
                    targetMouth,
                    Math.min(1, 0.92 * env + 0.1 * Math.sin(t * 24)),
                  );
                  roarFluff = 0.045 * Math.sin(t * 16) * env;
                  tailExtra += Math.sin(t * 20) * 0.42 * env;
                  if (frontPropAttach === "body") {
                    propExtra += (-0.07 + Math.sin(t * 18) * 0.07) * env;
                    propOffsetY -= 5 * env;
                  } else {
                    propExtra += (-0.16 + Math.sin(t * 19) * 0.045) * env;
                    propOffsetY -= 3.5 * env;
                    propStretch = Math.max(propStretch, 0.045 * env);
                  }
                  break;
                case "earWiggle":
                  earLExtra += Math.sin(t * 22) * 0.95 * env;
                  earRExtra -= Math.sin(t * 22 + 0.6) * 0.95 * env;
                  targetZ += 0.35 * dir * env;
                  propExtra += Math.sin(t * 15) * 0.06 * env;
                  break;
                case "tailSwish":
                  tailExtra += Math.sin(t * 17) * 0.55 * env;
                  targetZ += Math.sin(t * 8.5) * 0.18 * env;
                  targetMouth = Math.max(targetMouth, 0.35 * env);
                  if (frontPropAttach === "body") {
                    propExtra += Math.sin(t * 16) * 0.11 * env;
                  } else {
                    propExtra += (-0.08 + Math.sin(t * 15) * 0.08) * env;
                  }
                  break;
                case "shyNod":
                  targetY += 0.55 * env;
                  targetZ += 0.22 * dir * env;
                  actionBlink = Math.min(1, env * 1.25);
                  propExtra += (frontPropAttach === "body" ? -0.05 : 0.07) * env;
                  break;
                case "curiousTilt":
                  targetZ += 0.72 * dir * env;
                  targetX += 0.42 * dir * env;
                  earLExtra -= 0.35 * dir * env;
                  earRExtra -= 0.35 * dir * env;
                  propExtra += (frontPropAttach === "body" ? 0.07 : -0.08) * dir * env;
                  break;
              }
              if (st.action.remaining <= 0) st.action = null;
            }

            stepSpring(st.headX, targetX, 34, 7.2, dt);
            stepSpring(st.headY, targetY, 34, 7.2, dt);
            stepSpring(st.headZ, targetZ, 28, 6.4, dt);
            stepSpring(st.maneLagX, st.headX.x * 18, 18, 4.2, dt);
            stepSpring(st.maneLagY, st.headY.x * 12, 18, 4.2, dt);
            stepSpring(st.maneLagRot, -st.headZ.v * 0.35, 22, 4.0, dt);
            stepSpring(st.earLRot, -st.headY.x * 0.45 + earLExtra, 42, 4.6, dt);
            stepSpring(st.earRRot, st.headY.x * 0.45 + earRExtra, 42, 4.6, dt);
            stepSpring(st.tailRot, 0, 26, 3.4, dt);
            stepSpring(st.propRot, propTarget, 32, 4.2, dt);
            stepSpring(st.bodySquish, 0, 58, 6.8, dt);
            stepSpring(st.mouthOpen, targetMouth, 115, 14, dt);

            if (st.blinkElapsed >= 0) {
              st.blinkElapsed += dt;
              const bp = st.blinkElapsed / 0.16;
              if (bp >= 1) {
                st.blinkElapsed = -1;
                st.blinkVal = 0;
                st.nextBlinkAt = t + 2.4 + Math.random() * 3.2;
              } else {
                st.blinkVal = Math.sin(bp * Math.PI);
              }
            } else if (t >= st.nextBlinkAt) {
              st.blinkElapsed = 0;
            }

            for (let i = st.motes.length - 1; i >= 0; i--) {
              const m = st.motes[i];
              m.x += m.vx * dt;
              m.y += m.vy * dt;
              m.vy += 42 * dt;
              m.life -= dt * 1.15;
              if (m.life <= 0) st.motes.splice(i, 1);
            }

            const { pivots, canvasSize } = rig;
            ctx.clearRect(0, 0, canvas.width, canvas.height);

            // Preserve original 2048x1792 framing inside the 1024x1024 rig canvas (64px top/bottom pad)
            const visibleW = canvasSize;
            const visibleH = (canvasSize * 1792) / 2048;
            const scale = Math.min(canvas.width / visibleW, canvas.height / visibleH);
            const ox = (canvas.width - canvasSize * scale) / 2;
            const oy = (canvas.height - canvasSize * scale) / 2;

            ctx.save();
            ctx.translate(ox, oy);
            ctx.scale(scale, scale);

            const breath = Math.sin(t * 2.1) * motionScale;
            const bodyScaleY = 1 + breath * 0.018 - st.bodySquish.x * 0.05;
            const bodyScaleX = 1 - breath * 0.009 + st.bodySquish.x * 0.04;

            const hx = st.headX.x;
            const hy = st.headY.x;
            const hz = st.headZ.x;
            const headRot = hz * 0.14 + hx * 0.055;
            const headBobY = -breath * 6.5 + st.bodySquish.x * 16 + hy * 14;
            const headShiftX = hx * 18;

            const tailIdle = (Math.sin(t * 2.6) * 0.08 + Math.sin(t * 5.2) * 0.025) * motionScale;
            const tailAngle = (tailIdle + st.tailRot.x * 0.18 + tailExtra) * tailAmp;

            // 1. Tail
            if (sprites.tail && pivots.tail) {
              ctx.save();
              ctx.translate(pivots.tail.x, pivots.tail.y);
              ctx.rotate(tailAngle);
              ctx.translate(-pivots.tail.x, -pivots.tail.y);
              ctx.drawImage(sprites.tail, 0, 0);
              ctx.restore();
            }

            // 2. Body
            ctx.save();
            ctx.translate(pivots.body.x, pivots.body.y);
            ctx.scale(bodyScaleX, bodyScaleY);
            ctx.translate(-pivots.body.x, -pivots.body.y);
            ctx.drawImage(bodySprite, 0, 0);
            ctx.restore();

            // 2b. Body-attached wings / flippers (e.g. penguin flippers, owl/butterfly wings)
            if (earAttach === "body") {
              const wingIdle = Math.sin(t * 2.4) * 0.06 * motionScale;
              if (sprites.ear_l && pivots.earL) {
                const dx = (pivots.earL.x - pivots.body.x) * (bodyScaleX - 1);
                const dy = (pivots.earL.y - pivots.body.y) * (bodyScaleY - 1);
                ctx.save();
                ctx.translate(dx, dy);
                ctx.translate(pivots.earL.x, pivots.earL.y);
                ctx.rotate((wingIdle + st.earLRot.x * 0.14) * earAmp);
                ctx.translate(-pivots.earL.x, -pivots.earL.y);
                ctx.drawImage(sprites.ear_l, 0, 0);
                ctx.restore();
              }
              if (sprites.ear_r && pivots.earR) {
                const dx = (pivots.earR.x - pivots.body.x) * (bodyScaleX - 1);
                const dy = (pivots.earR.y - pivots.body.y) * (bodyScaleY - 1);
                ctx.save();
                ctx.translate(dx, dy);
                ctx.translate(pivots.earR.x, pivots.earR.y);
                ctx.rotate((-wingIdle + st.earRRot.x * 0.14) * earAmp);
                ctx.translate(-pivots.earR.x, -pivots.earR.y);
                ctx.drawImage(sprites.ear_r, 0, 0);
                ctx.restore();
              }
            }

            // 3. Body-attached front prop (e.g. panda bamboo)
            if (sprites.front_prop && pivots.frontProp && frontPropAttach === "body") {
              const propIdle =
                (Math.sin(t * 2.1 + 0.45) * 0.032 + Math.sin(t * 4.2) * 0.01) * motionScale;
              const propBobY = Math.sin(t * 2.1 + 0.3) * 2 * motionScale + propOffsetY;
              const propAngle = propIdle + st.propRot.x * 0.1 + propExtra;
              const bodyDx = (pivots.frontProp.x - pivots.body.x) * (bodyScaleX - 1);
              const bodyDy = (pivots.frontProp.y - pivots.body.y) * (bodyScaleY - 1);
              ctx.save();
              ctx.translate(bodyDx, bodyDy + propBobY);
              ctx.translate(pivots.frontProp.x, pivots.frontProp.y);
              ctx.rotate(propAngle);
              ctx.translate(-pivots.frontProp.x, -pivots.frontProp.y);
              ctx.drawImage(sprites.front_prop, 0, 0);
              ctx.restore();
            }

            // 4. Solid mane with spring inertia
            if (sprites.mane && pivots.mane) {
              const maneScale = 1 + breath * 0.015 + Math.abs(st.maneLagRot.x) * 0.018 + roarFluff;
              ctx.save();
              ctx.translate(
                pivots.neck.x + st.maneLagX.x * 0.65,
                pivots.neck.y + headBobY * 0.92 + st.maneLagY.x * 0.6,
              );
              ctx.rotate(headRot * 0.78 + st.maneLagRot.x * 0.12);
              ctx.translate(pivots.mane.x - pivots.neck.x, pivots.mane.y - pivots.neck.y);
              ctx.scale(maneScale, maneScale);
              ctx.translate(-pivots.mane.x, -pivots.mane.y);
              ctx.drawImage(sprites.mane, 0, 0);
              ctx.restore();
            }

            // 5. Head group (ears, clean face, eyes, mouth, head-attached front prop)
            ctx.save();
            ctx.translate(pivots.neck.x + headShiftX, pivots.neck.y + headBobY);
            ctx.rotate(headRot);
            ctx.translate(-pivots.neck.x, -pivots.neck.y);

            // Ears (head-attached)
            if (earAttach !== "body" && sprites.ear_l && pivots.earL) {
              ctx.save();
              ctx.translate(-hx * 7, -hy * 4);
              ctx.translate(pivots.earL.x, pivots.earL.y);
              ctx.rotate(st.earLRot.x * 0.14 * earAmp - headRot * 0.25);
              ctx.translate(-pivots.earL.x, -pivots.earL.y);
              ctx.drawImage(sprites.ear_l, 0, 0);
              ctx.restore();
            }

            if (earAttach !== "body" && sprites.ear_r && pivots.earR) {
              ctx.save();
              ctx.translate(-hx * 7, -hy * 4);
              ctx.translate(pivots.earR.x, pivots.earR.y);
              ctx.rotate(st.earRRot.x * 0.14 * earAmp - headRot * 0.25);
              ctx.translate(-pivots.earR.x, -pivots.earR.y);
              ctx.drawImage(sprites.ear_r, 0, 0);
              ctx.restore();
            }

            // Clean face
            ctx.save();
            ctx.translate(hx * 7, hy * 5);
            ctx.drawImage(headCleanSprite, 0, 0);
            ctx.restore();

            // Eyes
            const blink = Math.max(st.blinkVal, actionBlink);
            const eyeSides: { open: HTMLImageElement; closed: HTMLImageElement; pivot: Point }[] = [
              { open: eyeLOpenSprite, closed: eyeLClosedSprite, pivot: pivots.eyeL },
            ];
            if (eyeROpenSprite && eyeRClosedSprite && pivots.eyeR) {
              eyeSides.push({
                open: eyeROpenSprite,
                closed: eyeRClosedSprite,
                pivot: pivots.eyeR,
              });
            }
            for (const side of eyeSides) {
              ctx.save();
              ctx.translate(hx * 16, hy * 11);
              if (blink < 0.65) {
                const openAlpha = 1 - Math.max(0, (blink - 0.35) / 0.3);
                const squashY = Math.max(0.15, 1 - blink * 1.15);
                ctx.save();
                ctx.globalAlpha = openAlpha;
                ctx.translate(side.pivot.x, side.pivot.y);
                ctx.scale(1 + blink * 0.12, squashY);
                ctx.translate(-side.pivot.x, -side.pivot.y);
                ctx.drawImage(side.open, 0, 0);
                if (showCatchlight) {
                  ctx.fillStyle = "rgba(255, 250, 236, 0.72)";
                  ctx.beginPath();
                  ctx.arc(
                    side.pivot.x - 5 + hx * 3.5,
                    side.pivot.y - 7 + hy * 2.5,
                    4.2,
                    0,
                    Math.PI * 2,
                  );
                  ctx.fill();
                }
                ctx.restore();
              }
              if (blink > 0.32) {
                const closedAlpha = Math.min(1, (blink - 0.32) / 0.32);
                ctx.save();
                ctx.globalAlpha = closedAlpha;
                ctx.translate(side.pivot.x, side.pivot.y - blink * 2);
                ctx.scale(1, 0.75 + blink * 0.28);
                ctx.translate(-side.pivot.x, -side.pivot.y);
                ctx.drawImage(side.closed, 0, 0);
                ctx.restore();
              }
              ctx.restore();
            }

            // Mouth
            if (sprites.mouth_closed || (sprites.mouth_open && pivots.mouth)) {
              const mouthOpen = Math.min(1, Math.max(0, st.mouthOpen.x));
              ctx.save();
              ctx.translate(hx * 14, hy * 9);
              if (sprites.mouth_closed && (!sprites.mouth_open || mouthOpen < 0.25)) {
                ctx.globalAlpha = sprites.mouth_open ? 1 - mouthOpen * 3.2 : 1;
                ctx.drawImage(sprites.mouth_closed, 0, 0);
              }
              if (sprites.mouth_open && pivots.mouth && mouthOpen > 0.04) {
                ctx.globalAlpha = Math.min(1, mouthOpen * 4.5);
                ctx.translate(pivots.mouth.x, pivots.mouth.y);
                ctx.scale(0.92 + mouthOpen * 0.14, 0.32 + mouthOpen * 0.76);
                ctx.translate(-pivots.mouth.x, -pivots.mouth.y);
                ctx.drawImage(sprites.mouth_open, 0, 0);
              }
              ctx.restore();
            }

            // Head-attached front prop (e.g. elephant trunk)
            if (sprites.front_prop && pivots.frontProp && frontPropAttach !== "body") {
              const propIdle =
                (Math.sin(t * 2) * 0.045 + Math.sin(t * 4.1 + 0.6) * 0.015) * motionScale;
              const propAngle = propIdle + st.propRot.x * 0.1 + propExtra;
              ctx.save();
              ctx.translate(hx * 14, hy * 9 + propOffsetY);
              ctx.translate(pivots.frontProp.x, pivots.frontProp.y);
              ctx.rotate(propAngle);
              ctx.scale(1 + propStretch, 1 - propStretch * 0.6);
              ctx.translate(-pivots.frontProp.x, -pivots.frontProp.y);
              ctx.drawImage(sprites.front_prop, 0, 0);
              ctx.restore();
            }

            ctx.restore();

            // Sparkle motes on tap interaction
            for (const m of st.motes) {
              ctx.save();
              ctx.globalAlpha = Math.max(0, m.life);
              ctx.fillStyle = m.color;
              ctx.beginPath();
              ctx.arc(m.x, m.y, m.r * (0.6 + m.life * 0.5), 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }

            ctx.restore();
          }

          rafId = requestAnimationFrame(frame);
        };

        rafId = requestAnimationFrame(frame);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [rig]);

  return (
    <canvas
      ref={canvasRef}
      className={`picture-image live2d-canvas${ready ? " is-ready" : ""}`}
      aria-hidden="true"
    />
  );
}
