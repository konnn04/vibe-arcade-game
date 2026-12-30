import React, { useEffect, useRef } from 'react';
import { buildScene, SceneSpec } from '../character/scenes';
import { getStudio } from '../character/studio';
import { useMatch } from './shared';

/** Plays a short 3D scene. A new `id` starts it again. */
export function Theater({ spec, id, sky, free, className = '' }: { spec: SceneSpec; id: string; sky: string; free?: boolean; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const { session } = useMatch();
  useEffect(() => {
    try {
      const studio = getStudio();
      studio.pace = free ? () => 1 : () => session.rate;
      const stop = studio.show(host.current!, buildScene(spec));
      return () => { stop(); studio.pace = () => 1; };
    } catch (error) {
      // No WebGL left: the card still says what happened.
      console.warn(error);
    }
  }, [id]);
  return <div ref={host} className={`theater sky-${sky} ${className}`} aria-hidden="true" />;
}
