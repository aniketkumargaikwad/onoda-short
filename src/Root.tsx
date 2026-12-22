import React from 'react';
import {Composition} from 'remotion';
import {Video, TOTAL_FRAMES} from './Video';
import {FontGate} from './lib/fonts';

const VideoG = () => (
  <FontGate>
    <Video />
  </FontGate>
);
export const Root = () => <Composition id="Onoda" component={VideoG} durationInFrames={TOTAL_FRAMES} fps={30} width={1080} height={1920} />;
