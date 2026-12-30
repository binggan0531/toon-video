import React from "react";
import { Easing } from "remotion";
import { GuyProps, K, k, ol, P, T } from "./ToonParts";

/* 手上的道具：原點在手心，放進 Guy 的 holdL／holdR，會跟著手動並蓋過手。人物 flip 時道具也會鏡像，有字的不要放這裡。 */

export const Flag: React.FC<{ color?: string }> = ({ color = K.yellow }) => (
  <g><path d="M0 34 V-130" {...ol} strokeWidth={11} /><path d="M0 -130 h110 l-26 34 l26 34 h-110Z" fill={color} {...ol} /></g>
);

/** rot：0 槌頭朝上，正的往前倒。 */
export const Hammer: React.FC<{ rot?: number }> = ({ rot = 0 }) => (
  <g transform={`rotate(${rot})`}><path d="M0 26 V-92" {...ol} strokeWidth={14} /><rect x={-42} y={-132} width={84} height={46} rx={10} fill={K.grey} {...ol} /></g>
);

/** rot：0 鏡片在手的正上方，90 在前方。鏡片要朝向被看的東西。 */
export const Loupe: React.FC<{ rot?: number; r?: number }> = ({ rot = 0, r = 46 }) => (
  <g transform={`rotate(${rot})`}><path d="M0 22 V-50" {...ol} strokeWidth={14} /><circle cy={-50 - r} r={r} fill="#DDF1F2" fillOpacity={0.45} {...ol} strokeWidth={10} /></g>
);

/** 橫過身體的長道具，放進 Guy 的 across。兩隻手的位置也要傳給 Guy；near 是外側手（handL）。 */
export const Broom: React.FC<{ near: P; far: P }> = ({ near, far }) => {
  const a = (Math.atan2(far[1] - near[1], far[0] - near[0]) * 180) / Math.PI;
  return (
    <g transform={`translate(${near[0]} ${near[1]}) rotate(${a})`}>
      <path d="M-70 0 H170" stroke={K.ink} strokeWidth={22} strokeLinecap="round" /><path d="M-70 0 H170" stroke="#D9A566" strokeWidth={9} strokeLinecap="round" />
      <path d="M165 -20 L238 -44 V44 L165 20Z" fill={K.yellow} {...ol} /><path d="M196 -14 H232 M196 12 H232" {...ol} strokeWidth={5} />
    </g>
  );
};

/** 印章。s 傳 slam(f, 開始格)。 */
export const Stamp: React.FC<{ x: number; y: number; s: number; text: string; color?: string; w?: number }> = ({ x, y, s, text, color = K.red, w = 420 }) => (
  <g transform={`translate(${x} ${y}) rotate(-10) scale(${s})`}><rect x={-w / 2} y={-78} width={w} height={156} rx={18} fill={K.cream} stroke={color} strokeWidth={14} /><T x={0} y={34} size={94} fill={color}>{text}</T></g>
);
export const slam = (f: number, at: number) => (f < at ? 0 : k(f, [at, at + 7], [2.6, 1], Easing.in(Easing.quad)));

/** 揮棒、揮桿一次（往畫面右邊）：t＝開始後第幾格；7 重心往後、13 打到、19 收棒。展開到 Guy 上即可，不要另外給手腳和 lift。 */
export const swingBat = (t: number): Partial<GuyProps> => {
  const pose = (ready: number, load: number, hit: number, end: number) => k(t, [0, 7, 13, 19], [ready, load, hit, end], Easing.linear);
  const grip: P = [pose(-24, -34, 84, 60), pose(-146, -146, -126, -136)];
  // 球棒繞身體水平轉一圈再投影：spin 0 指向後面、90 朝鏡頭、180 指向前方、335 收到背後；tilt 是棒頭抬高的角度
  const spin = pose(20, 10, 180, 335), tilt = pose(66, 50, 2, 10);
  const aim = (deg: number): P => {
    const a = (deg * Math.PI) / 180, e = (tilt * Math.PI) / 180;
    return [-Math.cos(a) * Math.cos(e), -Math.sin(e) + Math.sin(a) * Math.cos(e) * 0.16];
  };
  const dir = aim(spin), reach = Math.hypot(...dir), rot = (Math.atan2(dir[1], dir[0]) * 180) / Math.PI;
  const on = (d: number): P => [grip[0] + dir[0] * d, grip[1] + dir[1] * d];
  const bat = <g transform={`translate(${grip[0]} ${grip[1]}) rotate(${rot})`}><path d={`M-10 -7 L${150 * reach} -18 Q${150 * reach + 22} 0 ${150 * reach} 18 L-10 7Z`} fill="#D9A566" {...ol} /></g>;
  const smear = t > 7 && t <= 15 && <path d={`M${grip.join(" ")} ${[0, 20, 40, 60, 80].map((d) => aim(spin - d)).map((p) => `L${grip[0] + p[0] * 160} ${grip[1] + p[1] * 160}`).join(" ")}Z`} fill={K.cream} opacity={0.4} />;
  const wrapped = spin > 190;
  return {
    side: true, lift: 22, lean: pose(-3, -8, 5, 3), handL: on(6), handR: on(36),
    footL: [-46, 0], footR: [pose(40, 34, 62, 62), pose(0, -16, 0, 0)], footRot: [pose(0, 0, 18, 30), 0],
    behind: wrapped && bat, across: <>{smear}{!wrapped && bat}</>,
  };
};
