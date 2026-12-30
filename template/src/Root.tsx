import React from "react";
import { Composition, Series } from "remotion";
import data from "./data.json";
import { SCENES } from "./scenes";

const Video: React.FC = () => (
  <Series>
    {data.scenes.map((s) => {
      const Body = SCENES[s.name];
      if (!Body) throw new Error(`scenes.tsx 沒有場景 ${s.name}`);
      return <Series.Sequence key={s.name} name={s.name} durationInFrames={s.durationInFrames}><Body /></Series.Sequence>;
    })}
  </Series>
);

export const RemotionRoot: React.FC = () => (
  <Composition id="Toon" component={Video} fps={data.fps} width={1920} height={1080}
    durationInFrames={data.scenes.reduce((n, s) => n + s.durationInFrames, 0)} />
);
