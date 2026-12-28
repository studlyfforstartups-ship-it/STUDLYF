import * as THREE from 'three';

/**
 * Synchronized CSS + Three.js color palette for each Time-of-Day preset.
 * Matches Stripe's 6 sky themes (pre-dawn, sunrise, daytime, dusk, sunset, night).
 */
export class ColorPalette {
  constructor(colorTop, colorBottom, colorStop) {
    this.colorTop = colorTop instanceof THREE.Color ? colorTop.clone() : new THREE.Color(colorTop);
    this.colorBottom =
      colorBottom instanceof THREE.Color ? colorBottom.clone() : new THREE.Color(colorBottom);
    this.colorStop = colorStop.clone();
  }

  static lerp(from, to, t) {
    return new ColorPalette(
      from.colorTop.clone().lerp(to.colorTop, t),
      from.colorBottom.clone().lerp(to.colorBottom, t),
      from.colorStop.clone().lerp(to.colorStop, t)
    );
  }
}

export const TIME_OF_DAY_OPTIONS = [
  { value: 'pre-dawn', label: 'Pre-dawn' },
  { value: 'sunrise', label: 'Sunrise' },
  { value: 'daytime', label: 'Daytime' },
  { value: 'dusk', label: 'Dusk' },
  { value: 'sunset', label: 'Sunset' },
  { value: 'night', label: 'Night' },
];

export const THREE_COLOR_PALETTES = {
  'pre-dawn': new ColorPalette('#d91aff', '#0008ff', new THREE.Vector2(0, 0.75)),
  sunrise: new ColorPalette('#ff29b0', '#9435ed', new THREE.Vector2(0, 0.75)),
  daytime: new ColorPalette('#66c9ff', '#0000db', new THREE.Vector2(0, 0.75)),
  dusk: new ColorPalette('#66c9ff', '#0000ff', new THREE.Vector2(0, 0.75)),
  sunset: new ColorPalette('#f394ff', '#5b24db', new THREE.Vector2(0, 0.75)),
  night: new ColorPalette('#ffffff', '#ffffff', new THREE.Vector2(0, 0.66)),
};

/**
 * Picks initial sky theme from the visitor's local clock hour.
 * Note: defaults to 'daytime' if needed during SSR.
 */
export function getInitialTimeOfDay() {
  if (typeof window === 'undefined') return 'daytime';
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 8) return 'pre-dawn';
  if (hour >= 8 && hour < 11) return 'sunrise';
  if (hour >= 11 && hour < 16) return 'daytime';
  if (hour >= 16 && hour < 20) return 'dusk';
  if (hour >= 20 && hour < 23) return 'sunset';
  return 'night';
}
