'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Image wrapper with a shimmer placeholder while loading and an optional
 * fallback for missing/broken sources. Honors reduced-motion preferences and
 * handles images that finish loading from cache before `onLoad` fires.
 */
export function ProgressiveImage({
  src,
  alt = '',
  className = '',
  wrapperClassName = '',
  placeholderClassName = '',
  fallback = null,
  loading = 'lazy',
  decoding = 'async',
  fetchPriority,
  ...imgProps
}) {
  const imgRef = useRef(null);
  const [state, setState] = useState({
    src,
    status: src ? 'loading' : 'idle',
  });

  // A state for another `src` is stale; derive loading immediately for the
  // current source without synchronously resetting state in an effect.
  const status =
    state.src === src ? state.status : src ? 'loading' : 'idle';

  useEffect(() => {
    if (!src) return undefined;

    const image = imgRef.current;
    if (!image || !image.complete) return undefined;

    // Cached images can already be complete before effects run. Check after
    // commit to avoid reading the DOM during render.
    const timer = window.setTimeout(() => {
      setState({
        src,
        status: image.naturalWidth > 0 ? 'loaded' : 'error',
      });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [src]);

  if (!src || status === 'error' || status === 'idle') {
    return fallback;
  }

  return (
    <span
      className={`relative block overflow-hidden ${wrapperClassName}`}
      data-image-status={status}
    >
      {status !== 'loaded' && (
        <span
          aria-hidden="true"
          className={`skeleton-shimmer motion-reduce:animate-none absolute inset-0 block ${placeholderClassName}`}
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={loading}
        decoding={decoding}
        fetchPriority={fetchPriority}
        onLoad={() => setState({ src, status: 'loaded' })}
        onError={() => setState({ src, status: 'error' })}
        className={`${className} ${
          status === 'loaded' ? 'opacity-100' : 'opacity-0'
        } transition-opacity duration-300 motion-reduce:transition-none`}
        {...imgProps}
      />
    </span>
  );
}

export default ProgressiveImage;
