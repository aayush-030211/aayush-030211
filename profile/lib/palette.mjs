import crypto from 'node:crypto';

export const PALETTES = {
  dark: {
    mode: 'dark',
    card: '#0B0607',
    border: '#2A1114',
    surface: '#13090B',
    pillBg: '#1C0C0F',
    text: '#FFF5F5',
    muted: '#9E7B7F',
    accent: '#E51923',
    bright: '#FF3B47',
    sheen: '#FFB3B8',
    shadow: '#4E070C',
    levels: ['#180B0D', '#4A0A10', '#8A0E17', '#D61520', '#FF3B47'],
    portrait: [
      '#0B0506',
      '#1F0608',
      '#35080C',
      '#4E0A10',
      '#680C14',
      '#840E18',
      '#A1101C',
      '#BF1321',
      '#DC1B29',
      '#F13844',
      '#FF636D',
      '#FF9AA1'
    ],
    langColors: ['#FF3B47', '#D61520', '#FF7A82', '#8A0E17', '#4A0A10']
  },
  light: {
    mode: 'light',
    card: '#FCF6F4',
    border: '#ECD6D2',
    surface: '#F7ECE9',
    pillBg: '#F2E1DD',
    text: '#180809',
    muted: '#78585A',
    accent: '#D9141E',
    bright: '#A30B13',
    sheen: '#FF5C66',
    shadow: '#E7C1BA',
    levels: ['#F2E3E0', '#F8C2BC', '#EE7D75', '#D9141E', '#8C0910'],
    portrait: [
      '#F8ECEA',
      '#F5D8D3',
      '#F2C1BA',
      '#EEA69E',
      '#E9887F',
      '#E2665F',
      '#D83F41',
      '#C31C23',
      '#A40F17',
      '#810910',
      '#5C050A',
      '#360205'
    ],
    langColors: ['#D9141E', '#8C0910', '#EE7D75', '#5C0509', '#F8C2BC']
  }
};

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function shortHash(text) {
  return crypto.createHash('sha1').update(String(text)).digest('hex').slice(0, 7);
}

export function wrapText(text, maxChars, maxLines = 2) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (lines.length >= maxLines) {
        break;
      }
      current = word.length > maxChars ? word.slice(0, maxChars - 1) + '…' : word;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    const last = lines[maxLines - 1];
    if (!last.endsWith('…')) {
      lines[maxLines - 1] = last.length >= maxChars ? last.slice(0, maxChars - 1) + '…' : last + '…';
    }
  }

  return lines;
}

export function formatShortDate(isoDate) {
  if (!isoDate) return '—';
  const dt = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  });
}

export function formatNumber(n) {
  return Number(n || 0).toLocaleString('en-US');
}

export function getSampleData() {
  const weeks = [];
  const baseDate = new Date('2026-01-04T00:00:00Z');
  let longestDates = [];

  for (let w = 0; w < 52; w += 1) {
    const days = [];
    for (let d = 0; d < 7; d += 1) {
      const dt = new Date(baseDate.getTime() + (w * 7 + d) * 86400000);
      const iso = dt.toISOString().slice(0, 10);
      const idx = w * 7 + d;
      const inStreak = idx >= 245 && idx <= 262;
      let h = (idx + 1) * 0x9e3779b1;
      h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
      h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
      const rand = ((h ^ (h >>> 16)) >>> 0) % 100;
      let count = 0;
      if (inStreak) {
        count = 3 + (rand % 7);
        longestDates.push(iso);
      } else if (rand >= 48) {
        count = 1 + (rand % 8);
      }
      days.push({ date: iso, count, weekday: d });
    }
    weeks.push(days);
  }

  return {
    isSample: true,
    stats: {
      commits: 184,
      prs: 14,
      issues: 9,
      stars: 26,
      repos: 6,
      followers: 12
    },
    languages: [
      { name: 'Kotlin', pct: 34 },
      { name: 'TypeScript', pct: 28 },
      { name: 'JavaScript', pct: 22 },
      { name: 'Python', pct: 10 },
      { name: 'CSS', pct: 6 }
    ],
    calendar: weeks,
    streaks: {
      totalContributions: 412,
      currentStreak: 5,
      currentStart: '2026-12-13',
      currentEnd: '2026-12-17',
      longestStreak: longestDates.length,
      longestStart: longestDates[0],
      longestEnd: longestDates[longestDates.length - 1],
      longestDates
    }
  };
}
