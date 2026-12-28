import React, { useEffect, useRef, useState } from 'react';
import { THREE_COLOR_PALETTES } from './palettes';
import { EcosystemVizController } from './scenes';

function checkWebGL2Support() {
  if (typeof window === 'undefined') return false;
  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    if (!gl) return false;
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    return Number(maxTex) >= 2048;
  } catch {
    return false;
  }
}

/**
 * WebGL2 Three.js canvas host with IntersectionObserver pause/play,
 * debounced ResizeObserver, reduced-motion static render, and fallback UI.
 */
export function EcosystemVizCanvas({ activeIndex, timeOfDay, isPlayingAmbientMotion }) {
  const canvasRef = useRef(null);
  const controllerRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);
  const [webglFailed, setWebglFailed] = useState(() => !checkWebGL2Support());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || webglFailed) return undefined;

    let controller = null;
    try {
      const palette = THREE_COLOR_PALETTES[timeOfDay] || THREE_COLOR_PALETTES.sunrise;
      controller = new EcosystemVizController(canvas, palette);
      controllerRef.current = controller;
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.08 }
    );
    observer.observe(canvas);

    let resizeTimer = null;
    const ro = new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        controllerRef.current?.resize();
      }, 180);
    });
    ro.observe(canvas);

    return () => {
      clearTimeout(resizeTimer);
      ro.disconnect();
      observer.disconnect();
      controllerRef.current?.dispose();
      controllerRef.current = null;
    };
  }, [webglFailed]);

  useEffect(() => {
    const ctrl = controllerRef.current;
    if (!ctrl || webglFailed) return;

    if (isVisible) {
      ctrl.initScene();
      ctrl.setPaused(!isPlayingAmbientMotion);
      ctrl.setAnimationIndex(activeIndex, isPlayingAmbientMotion);
      if (!isPlayingAmbientMotion) {
        ctrl.animations[0]?.cancelIntro?.();
        ctrl.renderActive();
      }
    } else {
      ctrl.setPaused(true);
    }
  }, [isVisible, activeIndex, isPlayingAmbientMotion, webglFailed]);

  useEffect(() => {
    const ctrl = controllerRef.current;
    if (!ctrl || webglFailed) return;
    const palette = THREE_COLOR_PALETTES[timeOfDay] || THREE_COLOR_PALETTES.sunrise;
    ctrl.setColorPalette(palette, isPlayingAmbientMotion && isVisible);
  }, [timeOfDay, isPlayingAmbientMotion, isVisible, webglFailed]);

  if (webglFailed) {
    return (
      <div className="data-viz data-viz--fallback" aria-hidden="true">
        <div className="data-viz__fallback-dots" />
      </div>
    );
  }

  return (
    <div className="data-viz">
      <canvas ref={canvasRef} className="data-viz__canvas" aria-hidden="true" />
    </div>
  );
}
