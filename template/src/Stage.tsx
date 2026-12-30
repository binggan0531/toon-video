import { Audio } from "@remotion/media";
import React from "react";
import { AbsoluteFill, Easing, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import data from "./data.json";
import { FONT, K, k, Limb, ol } from "./ToonParts";

type Scene = { name: string; audio: string | null; durationInFrames: number; lines: number[]; cues: { text: string; startMs: number; endMs: number }[] };

const scene = (name: string) => {
  const s = (data.scenes as Scene[]).find((q) => q.name === name);
  if (!s) throw new Error(`data.json 沒有場景 ${name}`);
  return s;
};
/** 每句旁白開始的格數。動作和鏡頭一律寫成 L[i] + 幾格，重錄旁白後才不用重調。 */
export const linesOf = (name: string) => scene(name).lines;

const Subtitle: React.FC<{ cues: Scene["cues"] }> = ({ cues }) => {
  const { fps } = useVideoConfig();
  const ms = (useCurrentFrame() / fps) * 1000;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 38, textAlign: "center", fontFamily: FONT, fontWeight: 900, fontSize: 48, color: "white", WebkitTextStroke: `12px ${K.ink}`, paintOrder: "stroke fill" }}>
      {cues.find((c) => ms >= c.startMs && ms < c.endMs)?.text}
    </div>
  );
};

/** 一場戲：手繪抖動濾鏡、旁白、字幕。 */
export const Stage: React.FC<{ name: string; children: React.ReactNode }> = ({ name, children }) => {
  const f = useCurrentFrame();
  const s = scene(name);
  return (
    <AbsoluteFill style={{ background: K.ink }}>
      <svg width={1920} height={1080} viewBox="0 0 1920 1080">
        <defs>
          {/* 比畫面大一點，抖動時邊緣才不會露底 */}
          <clipPath id="frame"><rect x={-14} y={-14} width={1948} height={1108} /></clipPath>
          {/* 範圍要超出畫面，否則邊緣會被抖出黑色斷線 */}
          <filter id="wobble" x={-14} y={-14} width={1948} height={1108} filterUnits="userSpaceOnUse">
            <feTurbulence type="fractalNoise" baseFrequency={0.013} numOctaves={1} seed={Math.floor(f / 5) % 4} result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale={9} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
        <g filter="url(#wobble)"><rect x={-14} y={-14} width={1948} height={1108} fill={K.sky} />{children}</g>
      </svg>
      <Subtitle cues={s.cues} />
      {s.audio && <Audio src={staticFile(s.audio)} />}
    </AbsoluteFill>
  );
};

/** 一個鏡頭，用橫移接下一個。第一個鏡頭 a=0，最後一個不要給 b。cam＝[格, 中心x, 中心y, 放大]；shake＝震動開始的格數。 */
export const Shot: React.FC<{ a: number; b?: number; cam?: [number, number, number, number][]; shake?: number[]; children: React.ReactNode }> = ({ a, b, cam, shake = [], children }) => {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const end = b ?? durationInFrames;
  if (f < a - 6 || f >= end + 6) return null;
  const dx = (a > 0 ? k(f, [a - 6, a + 6], [1920, 0]) : 0) - (b === undefined ? 0 : k(f, [b - 6, b + 6], [0, 1920]));
  const c = cam ?? [[a, 960, 540, 1], [end, 960, 530, 1.05]];
  const v = (i: 1 | 2 | 3) => (c.length > 1 ? k(f, c.map((q) => q[0]), c.map((q) => q[i]), Easing.inOut(Easing.quad)) : c[0][i]);
  const q = shake.reduce((n, at) => n + (f >= at && f < at + 10 ? Math.sin(f * 2.6) * 16 * (1 - (f - at) / 10) : 0), 0);
  return (
    <g transform={`translate(${dx} 0)`} clipPath="url(#frame)">
      <g transform={`translate(960 ${540 + q}) scale(${v(3)}) translate(${-v(1)} ${-v(2)})`}>{children}</g>
    </g>
  );
};

export const Room: React.FC<{ wall?: string; floor?: string; y?: number }> = ({ wall = "#F1C98B", floor = "#B7794F", y = 800 }) => (
  <g><rect x={-900} y={-900} width={3800} height={900 + y} fill={wall} /><rect x={-900} y={y} width={3800} height={1400} fill={floor} /><path d={`M-900 ${y} H2900`} {...ol} /></g>
);

export const Cloud: React.FC<{ x: number; y: number; s: number }> = ({ x, y, s }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M-90 20 Q-120 -30 -60 -36 Q-40 -84 10 -62 Q60 -84 74 -34 Q124 -24 96 20Z" fill="white" {...ol} />
);

export const Palm: React.FC<{ x: number; y: number; f: number }> = ({ x, y, f }) => {
  const sway = Math.sin((f + x) / 22) * 4;
  return (
    <g transform={`translate(${x} ${y}) rotate(${sway * 0.4})`}>
      <Limb a={[0, 0]} b={[14, -250]} bend={18} color="#B07B4A" w={18} />
      {[-160, -115, -65, -20, 25].map((a) => (
        <path key={a} transform={`translate(14 -250) rotate(${a + sway})`} d="M0 0 Q60 -44 128 14 Q60 -8 0 0Z" fill="#4E8D57" {...ol} strokeWidth={6} />
      ))}
    </g>
  );
};

export const Board: React.FC<{ x: number; y: number; w: number; children: React.ReactNode; rot?: number; s?: number }> = ({ x, y, w, children, rot = 0, s = 1 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    <rect x={-w / 2} y={-75} width={w} height={150} rx={16} fill={K.cream} {...ol} />
    {children}
  </g>
);
