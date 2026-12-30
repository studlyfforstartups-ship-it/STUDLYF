import React, { useCallback, useEffect, useRef, useState } from 'react';

const MIN_HEIGHT = 180;
const FALLBACK_HEIGHT = 460;

/**
 * Renders one of the art-directed STUDLYF sections as an auto-sizing,
 * same-origin iframe so its bespoke CSS/JS and animations stay pixel-faithful
 * without colliding with the rest of the React application.
 *
 * The bundled /sections/bridge.js reports content height and forwards CTA
 * clicks back to the parent app via postMessage.
 */
export function ArtifactSection({
  file,
  section,
  id,
  navSection,
  navSurface,
  title,
  className = '',
  onNavigate,
}) {
  const iframeRef = useRef(null);
  const [height, setHeight] = useState(FALLBACK_HEIGHT);

  const syncHeight = useCallback(() => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc?.body) return;
    let maxBottom = 0;
    for (const child of doc.body.children) {
      if (child.tagName === 'SCRIPT' || child.tagName === 'STYLE') continue;
      const bottom = child.getBoundingClientRect().bottom;
      if (bottom > maxBottom) maxBottom = bottom;
    }
    const h = Math.max(Math.ceil(maxBottom), Math.ceil(doc.body.getBoundingClientRect().height || 0));
    if (h > 0) setHeight(Math.max(MIN_HEIGHT, h));
  }, []);

  useEffect(() => {
    const handleMessage = (event) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      const data = event.data;
      if (!data || data.source !== 'studylf-section' || data.section !== section) return;

      if (data.type === 'studylf:height' && Number.isFinite(data.height)) {
        setHeight(Math.max(MIN_HEIGHT, Math.ceil(data.height)));
      } else if (data.type === 'studylf:navigate' && typeof data.route === 'string') {
        onNavigate?.(data.route);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [section, onNavigate]);

  const handleLoad = useCallback(() => {
    try {
      const doc = iframeRef.current?.contentDocument;
      if (doc?.documentElement) {
        doc.documentElement.style.overflow = 'hidden';
      }
    } catch {
      // Ignore cross-origin restrictions in hardened environments
    }
    syncHeight();
  }, [syncHeight]);

  return (
    <section
      id={id}
      data-nav-section={navSection}
      data-nav-surface={navSurface}
      aria-label={title}
      className={`relative w-full overflow-hidden ${className}`}
    >
      <iframe
        ref={iframeRef}
        src={`/sections/${file}`}
        title={title}
        onLoad={handleLoad}
        scrolling="no"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        style={{
          display: 'block',
          width: '100%',
          height: `${height}px`,
          border: 0,
          overflow: 'hidden',
          colorScheme: 'light',
        }}
      />
    </section>
  );
}

export default ArtifactSection;
