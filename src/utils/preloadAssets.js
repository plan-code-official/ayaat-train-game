import celebrationRobots from '../Celebration/assets/celbr.png';
import fireworksSoundUrl from '../Celebration/fireworks.mp3';
import panelArt from '../assets/results-panel-empty.png';
import celebrationTitle from '../ResultsPanel/assets/good.png';
import exitButtonImage from '../assets/Exit1.png';
import retryButtonImage from '../assets/retry.png';

// Keep references in memory to prevent garbage collection of decoded images/audio
const inMemoryCache = {
  images: [],
  audios: []
};

let hasPreloaded = false;

/**
 * Preloads all visual and audio assets for both the Celebration screen and Results Panel.
 * Triggered during idle time after initial load so it never competes with the Welcome Screen.
 */
export function preloadCelebrationAndResults() {
  if (hasPreloaded || typeof window === 'undefined') return;
  hasPreloaded = true;

  const images = [
    { url: celebrationRobots, label: 'celebration-robots' },
    { url: panelArt, label: 'results-panel-art' },
    { url: celebrationTitle, label: 'celebration-title' },
    { url: exitButtonImage, label: 'exit-button' },
    { url: retryButtonImage, label: 'retry-button' }
  ];

  // 1. Preload & decode images
  images.forEach(({ url, label }) => {
    try {
      if (!url) return;
      const img = new Image();
      img.src = url;
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {
          // Fallback handled silently
        });
      }
      inMemoryCache.images.push(img);
    } catch (err) {
      console.warn(`[AssetPreloader] Warning preloading ${label}:`, err);
    }
  });

  // 2. Preload fireworks audio
  try {
    if (fireworksSoundUrl) {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.src = fireworksSoundUrl;
      audio.load();
      inMemoryCache.audios.push(audio);
    }
  } catch (err) {
    console.warn('[AssetPreloader] Warning preloading audio:', err);
  }
}
