import * as si from 'simple-icons';

const CUSTOM_ICONS = {
  // Simple line-style icon for LinkedIn (removed from simple-icons v14+)
  linkedin: {
    type: 'stroke',
    paths: [
      '<rect x="3" y="3" width="18" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/>',
      '<line x1="8" y1="10.5" x2="8" y2="16.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
      '<circle cx="8" cy="7.5" r="1.1" fill="currentColor"/>',
      '<path d="M12 16.5v-4.2a2.2 2.2 0 0 1 4.4 0v4.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
    ]
  },
  email: {
    type: 'stroke',
    paths: [
      '<rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/>',
      '<path d="M4 6.5l8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    ]
  },
  repo: {
    type: 'stroke',
    paths: [
      '<path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H19v18H7.5A2.5 2.5 0 0 0 5 22V4.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
      '<path d="M5 18.5A2.5 2.5 0 0 1 7.5 16H19" fill="none" stroke="currentColor" stroke-width="1.8"/>'
    ]
  },
  code: {
    type: 'stroke',
    paths: [
      '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    ]
  }
};

function hexLuminance(hex) {
  const clean = String(hex || '').replace('#', '');
  if (clean.length !== 6) return 0.5;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function darkenHex(hex, factor = 0.78) {
  const clean = String(hex || '').replace('#', '');
  if (clean.length !== 6) return `#${clean}`;
  const ch = (idx) => Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(idx, idx + 2), 16) * factor)));
  return '#' + [ch(0), ch(2), ch(4)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export function getBrandIconColor(iconKey, mode, fallbackColor) {
  const siIcon = iconKey && si[iconKey];
  if (!siIcon?.hex) return fallbackColor;

  const hex = `#${siIcon.hex}`;
  const lum = hexLuminance(hex);

  if (mode === 'dark') {
    // Flip near-black monochrome logos (Next.js, Three.js, Express, Socket.io) to crisp white
    return lum < 0.06 ? '#FFF5F5' : hex;
  }

  // In light mode, gently deepen ultra-bright yellows/cyans (JS, React) so they stay crisp on cream
  return lum > 0.62 ? darkenHex(hex, 0.76) : hex;
}

export function renderIconSvg(iconKey, { x = 0, y = 0, size = 24, color = '#FF5A5E' } = {}) {
  const siIcon = iconKey && si[iconKey];
  const scale = size / 24;

  if (siIcon?.path) {
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><path d="${siIcon.path}" fill="${color}"/></g>`;
  }

  const fallback = CUSTOM_ICONS[iconKey] || CUSTOM_ICONS.code;
  const inner = fallback.paths.join('').replaceAll('currentColor', color);
  return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})">${inner}</g>`;
}
