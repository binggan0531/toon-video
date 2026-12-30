import React from "react";
import { Easing } from "remotion";
import { Broom, Flag, Hammer, Loupe, slam, Stamp, swingBat } from "./Props";
import { Board, Cloud, linesOf, Palm, Room, Shot, Stage } from "./Stage";
import { Ball, Guy, K, k, ol, P, pop, Robot, run, T, useToonFrame, walk } from "./ToonParts";

const GROUND = 900;
const SWEEP: { near: P; far: P } = { near: [-6, -128], far: [62, -84] };

/** 範例場景，示範每種零件的用法。做正式影片時整個換掉。 */
const Demo: React.FC = () => {
  const f = useToonFrame();
  const L = linesOf("demo");
  const S = 1.3, STOP = 45;
  const x = k(f, [0, STOP], [150, 700], Easing.linear);
  const rx = k(f, [0, 80], [-500, 2300], Easing.linear);
  const swing = f - L[2] - 20, hit = swing - 13;
  return (
    <Stage name="demo">
      {/* 走路、跑步、機器人 */}
      <Shot a={0} b={L[1]}>
        <Cloud x={400 + f * 0.4} y={200} s={1.2} /><Cloud x={1500 + f * 0.3} y={150} s={0.9} />
        <Palm x={1650} y={800} f={f} />
        <rect x={-300} y={800} width={2600} height={600} fill={K.grass} {...ol} />
        <Guy shirt={K.purple} cap={K.purple} x={rx} y={830} s={0.9} seed={3} {...run(rx / 0.9)} />
        <Robot x={1250} y={GROUND} s={0.9} armUp={k(f, [STOP, STOP + 15], [0, 1])} />
        <Guy shirt={K.red} hair="#2F2622" x={x} y={GROUND} s={S} mouth="grin" {...walk((x - 150) / S, k(f, [STOP - 8, STOP], [1, 0]))} />
      </Shot>
      {/* 道具、字牌、印章 */}
      <Shot a={L[1]} b={L[2]}>
        <Room />
        <Board x={520} y={280} w={560} s={pop(f, L[1] + 8)}><T x={0} y={30} size={80}>道具</T></Board>
        <Stamp x={1400} y={290} s={slam(f, L[1] + 24)} text="跟著手" />
        <Guy shirt={K.teal} hair="#4A3428" glasses x={250} y={GROUND} s={1.3} handR={[96, -210 + Math.sin(f / 4) * 14]} holdR={<Flag />} />
        <Guy shirt={K.red} hair="#2F2622" x={680} y={GROUND} s={1.3} seed={1} handR={[104, -165]} holdR={<Hammer rot={48 + Math.sin(f / 3) * 22} />} />
        <Guy shirt={K.yellow} hair="#1F1B1A" x={1080} y={GROUND} s={1.3} seed={2} side look={[6, 0]} handR={[84, -130]} holdR={<Loupe rot={55} />} />
        <Guy shirt="#8DA7D6" hair="#5B3B26" x={1570} y={GROUND} s={1.3} seed={4} side handL={SWEEP.near} handR={SWEEP.far} across={<Broom {...SWEEP} />} />
      </Shot>
      {/* 揮棒 */}
      <Shot a={L[2]} shake={[L[2] + 33]}>
        <rect x={-900} y={800} width={3800} height={900} fill={K.grass} {...ol} />
        <Guy shirt={K.purple} cap={K.purple} brim={K.ink} x={700} y={GROUND} s={1.5} mouth="grin" {...swingBat(swing)} />
        <Ball x={hit < 0 ? 960 - hit * 60 : 960 + hit * 34} y={hit < 0 ? 710 : 710 - hit * 26} rot={f * 25} r={26} />
      </Shot>
    </Stage>
  );
};

const Credits: React.FC = () => (
  <Stage name="credits">
    <Room wall="#CFE0C8" />
    <rect x={160} y={120} width={1600} height={640} rx={16} fill="#2E5D4B" {...ol} strokeWidth={18} />
    <T x={960} y={280} size={64} fill={K.cream}>參考資料</T>
    <T x={960} y={420} size={36} fill={K.cream}>旁白來源寫在這裡</T>
  </Stage>
);

export const SCENES: Record<string, React.FC> = { demo: Demo, credits: Credits };
