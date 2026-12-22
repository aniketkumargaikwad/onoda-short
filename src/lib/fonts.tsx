import React, {useEffect, useState} from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';

const FACES: [string, string, string][] = [
  ['Anton', 'fonts/Anton-Regular.ttf', '400'],
  ['Montserrat', 'fonts/Montserrat-Black.ttf', '900'],
  ['Montserrat', 'fonts/Montserrat-ExtraBold.ttf', '800'],
];

let loaded: Promise<void> | null = null;
const loadAll = () => {
  if (!loaded) {
    loaded = Promise.all(
      FACES.map(async ([family, file, weight]) => {
        const f = new FontFace(family, `url(${staticFile(file)})`, {weight});
        await f.load();
        document.fonts.add(f);
      }),
    ).then(() => undefined);
  }
  return loaded;
};

/** renders children only after the bundled fonts are ready (canvas text needs them) */
export const FontGate = ({children}: {children: React.ReactNode}) => {
  const [handle] = useState(() => delayRender('fonts'));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadAll().then(() => {
      setReady(true);
      continueRender(handle);
    });
  }, [handle]);
  return ready ? <>{children}</> : null;
};
