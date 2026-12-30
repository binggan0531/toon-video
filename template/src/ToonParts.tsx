import React from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";

export const K = {
  ink: "#2B2320", sky: "#A9D8D8", grass: "#7FB069", dirt: "#DDA76A", cream: "#FFF4DC",
  purple: "#6A4C9C", brown: "#7A4B2A", yellow: "#F4B93A", red: "#D9483B", teal: "#2F7F86", grey: "#B9B4AA", skin: "#F3C9A0",
};
export const FONT = '"Noto Sans TC", "Noto Sans CJK TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
export type P = [number, number];
type Mouth = "smile" | "flat" | "open" | "sad" | "grin";

/** 關鍵格之間補間；預設緩入緩出。 */
export const k = (f: number, t: number[], v: number[], easing = Easing.inOut(Easing.cubic)) =>
  interpolate(f, t, v, { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing });
/** 彈出：略微過頭再回來。 */
export const pop = (f: number, at: number, d = 12) => k(f, [at, at + d], [0, 1], Easing.out(Easing.back(2.2)));
/** 一拍二：動作每兩格才換一次，比較像手繪動畫。 */
export const useToonFrame = () => Math.floor(useCurrentFrame() / 2) * 2;

const line = { stroke: K.ink, strokeWidth: 7, strokeLinecap: "round", strokeLinejoin: "round" } as const;
export const ol = line;

export const Limb: React.FC<{ a: P; b: P; bend?: number; color: string; w?: number }> = ({ a, b, bend = 0, color, w = 22 }) => {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1;
  const d = `M${a[0]} ${a[1]} Q${mx - (dy / n) * bend} ${my + (dx / n) * bend} ${b[0]} ${b[1]}`;
  return (
    <g fill="none" strokeLinecap="round">
      <path d={d} stroke={K.ink} strokeWidth={w + 12} />
      <path d={d} stroke={color} strokeWidth={w} />
    </g>
  );
};

/** 手肘永遠往外、往下彎：手放下時和舉起時，彎的方向相反。side：1＝畫面右邊的手，-1＝左邊。 */
const elbow = (a: P, b: P, side: 1 | -1, amount: number) => {
  const down = (b[1] - a[1]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
  return side * amount * Math.max(-0.6, Math.min(1, (0.55 - down) / 0.35));
};
/** 舉過肩膀的手往外推，不擋到頭。 */
const clearHead = ([x, y]: P): P => [Math.sign(x || 1) * Math.max(Math.abs(x), k(y, [-215, -150], [104, 0])), y];

/** 一隻腳的跑步循環（往畫面右邊跑）：著地往後推 → 腳跟後踢 → 抬腿往前跨。 */
const stride1 = (ph: number, len: number): { p: P; rot: number } => {
  const u = (((ph / (2 * Math.PI)) % 1) + 1) % 1;
  const lin = (t: number[], v: number[]) => interpolate(u, t, v);
  return {
    p: [Math.cos(u * 2 * Math.PI) * len, -lin([0, 0.08, 0.42, 0.62, 0.8, 1], [8, 0, 0, 44, 30, 8])],
    rot: lin([0, 0.1, 0.35, 0.5, 0.64, 0.84, 1], [-18, 0, 0, 34, 62, 8, -18]),
  };
};
export const runFeet = (f: number, len = 40, speed = 2.4): Pick<GuyProps, "footL" | "footR" | "footRot"> => {
  const l = stride1(f / speed + Math.PI, len), r = stride1(f / speed, len);
  return { footL: l.p, footR: r.p, footRot: [l.rot, r.rot] };
};
const mixP = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** 手臂以肩膀為軸前後擺：先算手肘、再算手。角度 0 垂直往下、正的往前。 */
const swingHand = (sx: number, sy: number, len: number, upper: number, flex: number): P => {
  const u = (upper * Math.PI) / 180, l = ((upper + flex) * Math.PI) / 180;
  return [sx + (Math.sin(u) + Math.sin(l)) * len, sy + (Math.cos(u) + Math.cos(l)) * len];
};
const ARM = 44;
/** t：-1 擺到最後面（手在腰後）、1 擺到最前面（手到胸口）。 */
export const runHand = (sx: number, sy: number, t: number) => swingHand(sx, sy, ARM, -10 + t * 55, 75 + t * 10);
const walkHand = (sx: number, sy: number, t: number) => swingHand(sx, sy, 40, -4 + t * 30, 19 + t * 11);
/** 手臂長度固定時手肘該彎多少；手肘永遠在後面或下面。 */
export const elbowBend = (a: P, b: P) => 2 * Math.sqrt(Math.max(0, ARM ** 2 - (Math.hypot(b[0] - a[0], b[1] - a[1]) / 2) ** 2));
/** 側身站著時，近的手自然垂在身側。 */
const HANG: P = [-16, -74];
/** 站姿和移動姿勢之間補間；go：0 站著、1 全速。近的手（handL）在身體前面，和近的腳（footR）相反。 */
const gait = (go: number, l: { p: P; rot: number }, r: { p: P; rot: number }, lift: number, bob: number, hL: P, hR: P): Partial<GuyProps> =>
  // 站著也維持同樣的 lift，開步和停下時才不會忽高忽矮
  go <= 0 ? { lift } : {
    side: go, swing: go, lift: lift + bob * go, footL: mixP([-28, 0], l.p, go), footR: mixP([28, 0], r.p, go), footRot: [l.rot * go, r.rot * go],
    handL: mixP([-70, -85], hL, go), handR: mixP([70, -85], hR, go),
  };
/** 跑步。dist：已經移動的距離（人物自己的單位＝畫面距離 / s），腳步跟著距離走才不會滑步。 */
export const run = (dist: number, go = 1): Partial<GuyProps> => {
  const ph = dist / 60, c = Math.cos(ph);
  return gait(go, stride1(ph + Math.PI, 50), stride1(ph, 50), 24, Math.abs(Math.sin(ph)) * 8, runHand(-14, -150, -c), runHand(22, -150, c));
};
/** 走路：腳踩在地上時和地面同速往後，另一隻腳小步抬起往前。 */
export const walk = (dist: number, go = 1, len = 32): Partial<GuyProps> => {
  const ph = (dist * Math.PI) / (2 * len), c = Math.cos(ph);
  const foot = (a: number): { p: P; rot: number } => {
    const u = (((a / (2 * Math.PI)) % 1) + 1) % 1, w = (u - 0.5) * 2;
    return u < 0.5
      ? { p: [len * (1 - 4 * u), 0], rot: 0 }
      : { p: [len * (-1 + 2 * w * w * (3 - 2 * w)), -Math.sin(w * Math.PI) * 17], rot: interpolate(w, [0, 0.25, 0.7, 1], [0, 26, -6, 0]) };
  };
  const near = walkHand(-14, -150, -c);
  // 走路的人停下來也還是側身，近的手垂下來而不是往後撇
  return { ...gait(go, foot(ph + Math.PI), foot(ph), 26, Math.abs(Math.sin(ph)) * 5, near, walkHand(22, -150, c)), side: 1, handL: mixP(HANG, near, Math.max(0, go)) };
};

export type GuyProps = {
  x?: number; y?: number; s?: number; rot?: number; flip?: boolean;
  shirt: string; cap?: string; brim?: string; hair?: string; glasses?: boolean; tie?: boolean;
  handL?: P; handR?: P; footL?: P; footR?: P; look?: P; mouth?: Mouth; wide?: boolean; brow?: number; seed?: number;
  footRot?: [number, number];
  /** 手上的短道具（槌子、旗子、放大鏡…）：原點在手心，跟著手動，蓋過手。 */
  holdL?: React.ReactNode; holdR?: React.ReactNode;
  /** 身體前面、外側手臂下面的東西：掃把、繩子等橫過身體的長道具。座標是人物自己的。 */
  across?: React.ReactNode;
  /** 側身：左手畫在身體前面，右手在後面。給數字時是正面到側身的補間。 */
  side?: boolean | number;
  /** 走路、跑步的手臂：手肘照固定臂長彎。 */
  swing?: number;
  /** 畫在身體後面的道具。 */
  behind?: React.ReactNode;
  /** 上半身從腰往前傾，腳維持踩平。 */
  lean?: number;
  /** 只畫其中幾層，中間才夾得進道具：inner 內側手臂、body 腿和身體、outer 外側手臂。 */
  parts?: ("inner" | "body" | "outer")[];
  /** 上半身抬高，露出比較長的腿。 */
  lift?: number;
};

const MOUTH: Record<Mouth, React.ReactNode> = {
  smile: <path d="M-16 24 Q4 42 24 24" fill="none" {...line} strokeWidth={6} />,
  flat: <path d="M-10 30 H20" fill="none" {...line} strokeWidth={6} />,
  sad: <path d="M-14 36 Q4 20 22 36" fill="none" {...line} strokeWidth={6} />,
  open: <ellipse cx={5} cy={32} rx={13} ry={17} fill="#7C2B2B" {...line} strokeWidth={6} />,
  grin: <path d="M-20 20 H30 Q24 48 5 48 Q-14 48 -20 20Z" fill="white" {...line} strokeWidth={6} />,
};

/** 手在畫面上的位置（不含呼吸和 lift）。手上的道具用 holdL／holdR；這個只給「從手連到場景某處」的東西用，例如釣線。 */
export const handAt = (x: number, y: number, s: number, hand: P, rot = 0, flip = false, lean = 0): P => {
  const l = (lean * Math.PI) / 180, [a0, b0] = clearHead(hand), dy = b0 + 62;
  const r = (rot * Math.PI) / 180, a = a0 * Math.cos(l) - dy * Math.sin(l), b = a0 * Math.sin(l) + dy * Math.cos(l) - 62;
  return [x + (flip ? -s : s) * (a * Math.cos(r) - b * Math.sin(r)), y + s * (a * Math.sin(r) + b * Math.cos(r))];
};

/** 機器人手掌的位置（機器人自己的座標）。 */
export const robotHand = (armUp: number, d: 1 | -1 = 1): P =>
  [d * (135 + armUp * 10 + Math.sin(Math.max(0, Math.min(1, armUp)) * Math.PI) * 45), -95 - armUp * 170];

/** 原點在兩腳中間的地面。 */
export const Guy: React.FC<GuyProps> = ({
  x = 0, y = 0, s = 1, rot = 0, flip, shirt, cap, brim, hair, glasses, tie, handL: handL0, handR = [70, -85],
  footL = [-28, 0], footR = [28, 0], look = [0, 0], mouth = "smile", wide, brow = 0, holdL, holdR, across, seed = 0, footRot = [0, 0], side = 0, swing = 0, behind, lift = 0, lean = 0, parts = ["inner", "body", "outer"],
}) => {
  const f = useToonFrame();
  const sd = Number(side), sideways = sd > 0.3;
  const handL: P = handL0 ?? (sideways ? HANG : [-70, -85]);
  const breathe = Math.sin((f + seed * 17) / 9) * 2.5;
  const blink = (f + seed * 37) % 96 < 4;
  const eye = (ex: number) =>
    wide ? (
      <g>
        <circle cx={ex} cy={0} r={glasses ? 19 : 15} fill="white" {...line} strokeWidth={5} />
        <circle cx={ex + look[0] * 0.7} cy={look[1] * 0.7} r={6} fill={K.ink} />
      </g>
    ) : (
      <ellipse cx={ex + look[0]} cy={look[1]} rx={6.5} ry={blink ? 1.5 : 10} fill={K.ink} />
    );
  const [armL, armR] = ([[-38 + 24 * sd, handL, -1], [38 - 16 * sd, handR, 1]] as [number, P, 1 | -1][]).map(([sx, h, d]) => {
    const a: P = [sx, -150], b = clearHead(h);
    const still = k(b[0] - a[0], [-45, 15], [-10, 30]) * sd + elbow(a, b, d, 26) * (1 - sd);
    return (
      <g key={d}>
        <Limb a={a} b={b} bend={still + (elbowBend(a, b) - still) * swing} color={shirt} />
        <circle cx={b[0]} cy={b[1]} r={16} fill={K.skin} {...line} strokeWidth={6} />
      </g>
    );
  });
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s}) rotate(${rot})`}>
      {parts.includes("body") && <>
      <Limb a={[-18 + 10 * sd, -62 - lift]} b={[footL[0], footL[1] - 22]} bend={6 - 20 * sd} color="#F7F1E3" w={26} />
      <Limb a={[18 - 10 * sd, -62 - lift]} b={[footR[0], footR[1] - 22]} bend={-6 - 8 * sd} color="#F7F1E3" w={26} />
      {[footL, footR].map((p, i) => <path key={i} transform={`translate(${p[0]} ${p[1]}) rotate(${footRot[i]} 0 -22)`} d="M-20 4 V-16 Q-18 -28 0 -28 Q16 -28 20 -18 Q40 -16 40 4Z" fill={K.ink} {...line} strokeWidth={5} />)}
      </>}
      <g transform={`translate(0 ${breathe - lift}) rotate(${lean} 0 -62)`}>
        {parts.includes("body") && behind}
        {!sideways && parts.includes("outer") && armL}{parts.includes("inner") && armR}
        {parts.includes("body") && <>
        <path d="M-44 -172 Q0 -192 44 -172 L50 -62 Q0 -46 -50 -62Z" fill={shirt} {...line} />
        {tie && <path d="M0 -176 L12 -160 L6 -110 L0 -98 L-6 -110 L-12 -160Z" fill={K.red} {...line} strokeWidth={5} />}
        <g transform="translate(0 -232)">
          <circle r={66} fill={K.skin} {...line} />
          {hair && <path d="M-68 4 Q-78 -78 0 -78 Q78 -78 68 0 Q52 -34 20 -38 Q-20 -22 -68 4Z" fill={hair} {...line} />}
          {cap && (
            <>
              <path d="M-66 -14 Q-68 -86 0 -86 Q68 -86 65 -22 Q0 -34 -66 -14Z" fill={cap} {...line} />
              <path d="M4 -30 Q70 -46 108 -26 Q64 -14 6 -18Z" fill={brim ?? cap} {...line} />
            </>
          )}
          {eye(-16)}{eye(28)}
          {brow !== 0 && <path d={`M-30 ${-22 - brow} L-6 ${-22 + brow} M18 ${-22 + brow} L42 ${-22 - brow}`} {...line} strokeWidth={6} />}
          {glasses && !wide && <path d="M-36 0 a20 20 0 1 0 40 0 a20 20 0 1 0 -40 0 M8 0 a20 20 0 1 0 40 0 a20 20 0 1 0 -40 0 M4 0 H8" fill="none" {...line} strokeWidth={5} />}
          {MOUTH[mouth]}
        </g>
        {across}
        </>}
        {sideways && parts.includes("outer") && armL}
        {parts.includes("outer") && ([[handL, holdL], [handR, holdR]] as [P, React.ReactNode][]).map(([h, prop], i) => prop && <g key={i} transform={`translate(${clearHead(h).join(" ")})`}>{prop}</g>)}
      </g>
    </g>
  );
};

export const T: React.FC<{ x: number; y: number; size: number; fill?: string; children: React.ReactNode; anchor?: "middle" | "start"; stroke?: number }> = ({
  x, y, size, fill = K.ink, children, anchor = "middle", stroke = 0,
}) => (
  <text x={x} y={y} fontSize={size} fill={fill} textAnchor={anchor} fontWeight={900} fontFamily={FONT}
    stroke={K.ink} strokeWidth={stroke} strokeLinejoin="round" paintOrder="stroke">{children}</text>
);

export const Ball: React.FC<{ x: number; y: number; r?: number; rot?: number }> = ({ x, y, r = 24, rot = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${r / 24})`}>
    <circle r={24} fill="white" {...line} strokeWidth={6} />
    <path d="M-15 -17 Q-3 0 -15 17 M15 -17 Q3 0 15 17" fill="none" stroke={K.red} strokeWidth={4} />
  </g>
);

export const Robot: React.FC<{ x: number; y: number; s?: number; rot?: number; jaw?: number; look?: P; armUp?: number; worried?: boolean; step?: number }> = ({
  x, y, s = 1, rot = 0, jaw = 0, look = [0, 0], armUp = 0, worried, step,
}) => (
  <g transform={`translate(${x} ${y}) scale(${s}) rotate(${rot})`}>
    {([-1, 1] as const).map((d) => {
      const c = step === undefined ? 0 : Math.sin(step) * d;
      return <Limb key={d} a={[d * 45, -60]} b={[d * 50 + c * 22, -Math.max(0, c) * 24]} color={K.grey} w={26} />;
    })}
    {([-1, 1] as const).map((d) => {
      const a: P = [d * 85, -170], b = robotHand(armUp, d);
      return <Limb key={d} a={a} b={b} bend={elbow(a, b, d, 34)} color={K.grey} w={20} />;
    })}
    <rect x={-90} y={-215} width={180} height={160} rx={22} fill={K.teal} {...line} />
    <circle cx={-40} cy={-105} r={13} fill={K.red} {...line} strokeWidth={5} /><circle cx={0} cy={-105} r={13} fill={K.yellow} {...line} strokeWidth={5} />
    <path d="M30 -118 h34 M30 -104 h34 M30 -90 h34" {...line} strokeWidth={5} />
    <rect x={-62} y={-238 } width={124} height={26 } rx={8} fill={K.grey} {...line} />
    <path d="M0 -375 V-415" {...line} /><circle cy={-424} r={13} fill={K.red} {...line} strokeWidth={6} />
    {jaw > 0.05 && <rect x={-84} y={-275 - jaw * 44} width={168} height={jaw * 44 + 24} fill="#5A2328" {...line} />}
    <g transform={`translate(0 ${-jaw * 44})`}>
      <rect x={-95} y={-378} width={190} height={112} rx={24} fill={K.grey} {...line} />
      {[-40, 40].map((e) => (
        <g key={e}>
          <circle cx={e} cy={-322} r={27} fill="white" {...line} strokeWidth={6} />
          <circle cx={e + look[0]} cy={-322 + look[1]} r={11} fill={K.ink} />
        </g>
      ))}
      {worried && <path d="M-68 -356 L-22 -368 M68 -356 L22 -368" {...line} />}
    </g>
    <rect x={-95} y={-258} width={190} height={24} rx={10} fill={K.grey} {...line} />
  </g>
);

export const Star: React.FC<{ x: number; y: number; r: number; fill?: string; rot?: number }> = ({ x, y, r, fill = K.yellow, rot = 0 }) => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? r * 0.45 : r;
    return `${Math.cos(a) * q},${Math.sin(a) * q}`;
  }).join(" ");
  return <polygon points={pts} transform={`translate(${x} ${y}) rotate(${rot})`} fill={fill} {...line} strokeWidth={5} />;
};
