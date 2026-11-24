// What the visitor's device can do.
export const canTilt = typeof window !== 'undefined'
  && 'DeviceOrientationEvent' in window
  && window.matchMedia('(pointer: coarse)').matches;
export const canFullscreen = typeof document !== 'undefined' && document.fullscreenEnabled;

// Phones, small screens and Data Saver get the 2560x1280 encode (scripts/prepare-media.mjs
// writes it next to the full one as <name>-m.mp4): less to download and less than
// half the pixels to push to the GPU every frame.
export const preferLightVideo = typeof window !== 'undefined' && (
  window.matchMedia('(pointer: coarse)').matches
  || Math.max(window.screen.width, window.screen.height) <= 1366
  || navigator.connection?.saveData === true
);
export const lightVideoSrc = (src) => src.replace(/\.mp4$/i, '-m.mp4');
