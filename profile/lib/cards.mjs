import { buildSubsetFontCss } from './font.mjs';
import { getBrandIconColor, renderIconSvg } from './icons.mjs';
import {
  PALETTES,
  esc,
  formatNumber,
  formatShortDate,
  shortHash,
  wrapText
} from './palette.mjs';
import { buildNameGrid } from './pixelFont.mjs';

const CYCLE = '12s';

function reducedMotionCss() {
  return `
@media (prefers-reduced-motion: reduce) {
  .anim, .pop, .bar, .streak-hi, .name-cell, .name-bg, .name-lit, .name-sh, .tile, .fade, .branch, .status-done, .prog-sq, .badge-anim {
    animation: none !important;
    opacity: 1 !important;
    transform: none !important;
    stroke-dashoffset: 0 !important;
  }
}`;
}

async function wrapCard({ width, height, palette, label, textForFont, extraCss, defs = '', body }) {
  const fontCss = await buildSubsetFontCss(textForFont);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(label)}">
  <style>
${fontCss}
    .mono { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .title { font-size: 16px; font-weight: 700; fill: ${palette.text}; }
    .muted { font-size: 12.5px; font-weight: 400; fill: ${palette.muted}; }
    .badge-txt { font-size: 11px; font-weight: 700; fill: ${palette.muted}; }
${extraCss}
${reducedMotionCss()}
  </style>${defs ? `\n  <defs>${defs}</defs>` : ''}
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="14" fill="${palette.card}" stroke="${palette.border}" stroke-width="2"/>
${body}
</svg>
`;
}

function sampleBadge(palette, xRight, y = 16) {
  const w = 90;
  const h = 22;
  const x = xRight - w;
  return `<g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${palette.pillBg}" stroke="${palette.border}" stroke-width="1"/>
    <text x="${x + w / 2}" y="${y + 15}" text-anchor="middle" class="mono badge-txt">Sample data</text>
  </g>`;
}

export async function renderHeaderCard(config, portrait, mode) {
  const p = PALETTES[mode];
  const width = 1280;
  const height = 324;
  const nameGrid = buildNameGrid(config.displayName, 47, 11);

  // Portrait 120x160 ultra-sharp micro-squares (3:4 full image inside 210x274 frame)
  const pCols = portrait.cols || 120;
  const pRows = portrait.rows || 160;
  const pCell = 1.55;
  const pGap = 0.14;
  const pStep = pCell + pGap;
  const pX0 = 28.6;
  const pY0 = 27.0;
  const pCenterX = (pX0 + (pCols * pStep) / 2).toFixed(1);
  const pCenterY = (pY0 + (pRows * pStep) / 2).toFixed(1);
  const waveCount = 16;
  const maxRC = Math.max(1, (pCols - 1) + (pRows - 1));

  const waveCss = Array.from({ length: waveCount }, (_, i) => {
    const delay = (i * 0.05).toFixed(3);
    return `.pw${i} { animation-delay: ${delay}s; }`;
  }).join('\n    ');

  const waveBuckets = Array.from({ length: waveCount }, () =>
    Array.from({ length: p.portrait.length }, () => [])
  );

  for (const { r, c, darkIndex, lightIndex } of portrait.shades) {
    const shadeIdx = Math.min(p.portrait.length - 1, mode === 'dark' ? darkIndex : lightIndex);
    const wave = Math.min(waveCount - 1, Math.floor(((r + c) / maxRC) * waveCount));
    const x = (pX0 + c * pStep).toFixed(1);
    const y = (pY0 + r * pStep).toFixed(1);
    waveBuckets[wave][shadeIdx].push(`M${x} ${y}h${pCell}v${pCell}h-${pCell}z`);
  }

  const portraitGroups = waveBuckets
    .map((shadePaths, wave) => {
      const paths = shadePaths
        .map((cmds, shadeIdx) =>
          cmds.length ? `<path fill="${p.portrait[shadeIdx]}" d="${cmds.join('')}"/>` : ''
        )
        .filter(Boolean)
        .join('');
      return `<g class="pop pw${wave}" style="transform-origin: ${pCenterX}px ${pCenterY}px;">${paths}</g>`;
    })
    .join('\n    ');

  // Stylized 7x9 wordmark grid on right (47 cols -> 936.2px wide, x=278..1214.2)
  const nCell = 16.2;
  const nGap = 3.8;
  const nStep = nCell + nGap;
  const nX0 = 278;
  const nY0 = 24;

  const colCss = Array.from({ length: nameGrid.cols }, (_, c) => {
    const d = (c * 0.02).toFixed(3);
    return `.nc${c} { animation-delay: ${d}s; }`;
  }).join('\n    ');

  const bgCells = [];
  const shadowCells = [];
  const litCells = [];

  for (const { r, c, lit, randLevel } of nameGrid.cells) {
    const x = (nX0 + c * nStep).toFixed(1);
    const y = (nY0 + r * nStep).toFixed(1);
    const randFill = p.levels[randLevel];
    bgCells.push(
      `<rect class="name-bg nc${c}" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3" fill="${p.levels[0]}" style="--rand:${randFill};"/>`
    );
    if (lit) {
      shadowCells.push(
        `<rect class="name-sh nc${c}" x="${(Number(x) + 3).toFixed(1)}" y="${(Number(y) + 3).toFixed(1)}" width="${nCell}" height="${nCell}" rx="3" fill="${p.shadow}"/>`
      );
      litCells.push(
        `<rect class="name-lit nc${c}" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3" fill="${p.bright}" style="--rand:${randFill};"/>`
      );
    }
  }

  const roleText = config.role || '';
  const locationText = config.location || '';
  const tagText = 'custom os · android · web';

  const defs = mode === 'dark'
    ? `<filter id="crimsonGlow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="4.5" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>`
    : '';

  const extraCss = `
    @keyframes popIn {
      0%, 2% { opacity: 0; transform: scale(0.95); }
      11%, 90% { opacity: 1; transform: scale(1); }
      95%, 100% { opacity: 0; transform: scale(0.95); }
    }
    @keyframes nameBg {
      0% { opacity: 0; fill: var(--rand); }
      5%, 14% { opacity: 1; fill: var(--rand); }
      24%, 90% { opacity: 1; fill: ${p.levels[0]}; }
      95%, 100% { opacity: 0; fill: ${p.levels[0]}; }
    }
    @keyframes nameShadow {
      0%, 16% { opacity: 0; }
      24%, 90% { opacity: 1; }
      95%, 100% { opacity: 0; }
    }
    @keyframes nameLit {
      0% { opacity: 0; fill: var(--rand); transform: scale(0.75); }
      5%, 14% { opacity: 1; fill: var(--rand); transform: scale(1); }
      22% { opacity: 1; fill: ${p.bright}; transform: scale(1.07); }
      29% { opacity: 1; fill: ${p.bright}; transform: scale(1); }
      38% { opacity: 1; fill: ${p.sheen}; transform: scale(1.05); }
      48%, 90% { opacity: 1; fill: ${p.bright}; transform: scale(1); }
      95%, 100% { opacity: 0; fill: ${p.bright}; transform: scale(0.75); }
    }
    @keyframes textReveal {
      0%, 10% { opacity: 0; transform: translateY(5px); }
      20%, 90% { opacity: 1; transform: translateY(0); }
      95%, 100% { opacity: 0; transform: translateY(3px); }
    }
    .pop { animation: popIn ${CYCLE} cubic-bezier(0.22, 1, 0.36, 1) infinite; }
    .name-bg { animation: nameBg ${CYCLE} ease-in-out infinite; }
    .name-sh { animation: nameShadow ${CYCLE} ease-in-out infinite; }
    .name-lit {
      transform-box: fill-box;
      transform-origin: center;
      animation: nameLit ${CYCLE} ease-in-out infinite;
    }
    .fade { animation: textReveal ${CYCLE} ease-out infinite; }
    .role-txt { font-size: 17px; font-weight: 700; fill: ${p.text}; }
    .loc-txt { font-size: 13.5px; font-weight: 400; fill: ${p.muted}; }
    .pill-txt { font-size: 11px; font-weight: 700; fill: ${p.bright}; }
    ${waveCss}
    ${colCss}
  `;

  const body = `
  <rect x="25" y="25" width="210" height="274" rx="10" fill="${p.surface}" stroke="${p.border}" stroke-width="1.5"/>
  <g>
    ${portraitGroups}
  </g>
  <g>
    ${bgCells.join('\n    ')}
  </g>
  <g>
    ${shadowCells.join('\n    ')}
  </g>
  <g${mode === 'dark' ? ' filter="url(#crimsonGlow)"' : ''}>
    ${litCells.join('\n    ')}
  </g>
  <g class="fade">
    <text x="278" y="268" class="mono role-txt">${esc(roleText)}</text>
    <rect x="278" y="286" width="10" height="10" rx="2.5" fill="${p.bright}"/>
    <text x="296" y="296" class="mono loc-txt">${esc(locationText)}  ·  @${esc(config.username)}</text>
    <rect x="1000" y="279" width="214" height="24" rx="6" fill="${p.pillBg}" stroke="${p.border}" stroke-width="1"/>
    <text x="1107" y="295" text-anchor="middle" class="mono pill-txt">${esc(tagText)}</text>
  </g>`;

  return wrapCard({
    width,
    height,
    palette: p,
    label: `${config.displayName} GitHub Profile Header`,
    textForFont: `${roleText}${locationText}@${config.username}·${tagText}`,
    extraCss,
    defs,
    body
  });
}

export async function renderAboutCard(config, mode) {
  const p = PALETTES[mode];
  const commits = config.about || [];
  const width = 1280;
  const rowStep = 36;
  const firstY = 76;
  const lastY = firstY + Math.max(0, commits.length - 1) * rowStep;
  const height = lastY + 30;
  const lineLen = Math.max(10, lastY - firstY);

  let fontText = 'about git log --graph (HEAD -> main)';
  const rows = commits
    .map((entry, idx) => {
      const y = firstY + idx * rowStep;
      const hash = shortHash(entry.message);
      const isHead = Boolean(entry.head || idx === 0);
      const dateStr = entry.date || '';
      const msg = entry.message || '';
      fontText += hash + dateStr + msg;

      const delay = (0.16 + idx * 0.24).toFixed(2);
      const hashX = 68;
      const headLabel = '(HEAD -> main)';
      const msgX = isHead ? 268 : 146;

      return `<g class="fade" style="animation-delay: ${delay}s;">
      <circle cx="42" cy="${y - 4}" r="5" fill="${isHead ? p.bright : p.card}" stroke="${p.accent}" stroke-width="2.2"/>
      <text x="${hashX}" y="${y}" class="mono hash">${esc(hash)}</text>
      ${isHead ? `<text x="142" y="${y}" class="mono head-ref">${esc(headLabel)}</text>` : ''}
      <text x="${msgX}" y="${y}" class="mono msg">${esc(msg)}</text>
      <text x="1246" y="${y}" text-anchor="end" class="mono muted">${esc(dateStr)}</text>
    </g>`;
    })
    .join('\n    ');

  const extraCss = `
    @keyframes drawBranch {
      0%, 2% { stroke-dashoffset: ${lineLen}; opacity: 0; }
      4% { opacity: 1; }
      22%, 90% { stroke-dashoffset: 0; opacity: 1; }
      95%, 100% { stroke-dashoffset: ${lineLen}; opacity: 0; }
    }
    @keyframes rowIn {
      0%, 3% { opacity: 0; transform: translateX(-8px); }
      12%, 90% { opacity: 1; transform: translateX(0); }
      95%, 100% { opacity: 0; transform: translateX(-6px); }
    }
    .branch {
      stroke-dasharray: ${lineLen};
      animation: drawBranch ${CYCLE} ease-out infinite;
    }
    .fade { animation: rowIn ${CYCLE} ease-out infinite; }
    .hash { font-size: 13.5px; font-weight: 700; fill: ${p.bright}; }
    .head-ref { font-size: 13.5px; font-weight: 700; fill: ${p.accent}; }
    .msg { font-size: 13.5px; font-weight: 400; fill: ${p.text}; }
  `;

  const body = `
  <rect x="34" y="22" width="11" height="11" rx="2.5" fill="${p.bright}"/>
  <text x="54" y="33" class="mono title">about</text>
  <text x="120" y="33" class="mono muted">git log --graph</text>
  <line class="branch" x1="42" y1="${firstY - 4}" x2="42" y2="${lastY - 4}" stroke="${p.accent}" stroke-width="2.2" stroke-linecap="round"/>
  <g>
    ${rows}
  </g>`;

  return wrapCard({
    width,
    height,
    palette: p,
    label: 'About git log graph',
    textForFont: fontText,
    extraCss,
    body
  });
}

export async function renderStackCard(config, mode) {
  const p = PALETTES[mode];
  const stack = (config.stack || []).slice(0, 16);
  const cols = 8;
  const rowsCount = Math.ceil(stack.length / cols);
  const width = 1280;
  const tileW = 140;
  const tileH = 74;
  const gap = 13;
  const startX = 34;
  const startY = 56;
  const height = startY + rowsCount * tileH + Math.max(0, rowsCount - 1) * gap + 24;

  let fontText = `stack ls ~/stack | wc -l ${stack.length}`;
  const tiles = stack
    .map((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = startX + col * (tileW + gap);
      const y = startY + row * (tileH + gap);
      const delay = (idx * 0.075).toFixed(2);
      const label = item.name || '';
      fontText += label;

      const iconColor = getBrandIconColor(item.icon, mode, p.bright);
      const iconMarkup = renderIconSvg(item.icon, {
        x: x + (tileW - 26) / 2,
        y: y + 13,
        size: 26,
        color: iconColor
      });

      return `<g class="tile" style="animation-delay: ${delay}s;">
      <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${p.surface}" stroke="${p.border}" stroke-width="1.3"/>
      ${iconMarkup}
      <text x="${x + tileW / 2}" y="${y + 59}" text-anchor="middle" class="mono tool-txt">${esc(label)}</text>
    </g>`;
    })
    .join('\n    ');

  const extraCss = `
    @keyframes flipIn {
      0%, 2% { opacity: 0; transform: scaleX(0.2) scaleY(0.88); }
      11%, 90% { opacity: 1; transform: scaleX(1) scaleY(1); }
      95%, 100% { opacity: 0; transform: scaleX(0.2) scaleY(0.88); }
    }
    .tile {
      transform-box: fill-box;
      transform-origin: center;
      animation: flipIn ${CYCLE} cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    .tool-txt { font-size: 12px; font-weight: 700; fill: ${p.text}; }
  `;

  const body = `
  <rect x="34" y="22" width="11" height="11" rx="2.5" fill="${p.bright}"/>
  <text x="54" y="33" class="mono title">stack</text>
  <text x="120" y="33" class="mono muted">ls ~/stack | wc -l  ${stack.length}</text>
  <g>
    ${tiles}
  </g>`;

  return wrapCard({
    width,
    height,
    palette: p,
    label: 'Tech stack',
    textForFont: fontText,
    extraCss,
    body
  });
}

export async function renderStatsCard(data, mode) {
  const p = PALETTES[mode];
  const width = 630;
  const height = 238;
  const metrics = [
    { label: 'Commits', value: data.stats.commits },
    { label: 'PRs', value: data.stats.prs },
    { label: 'Issues', value: data.stats.issues },
    { label: 'Stars', value: data.stats.stars },
    { label: 'Repos', value: data.stats.repos }
  ];

  const colCount = metrics.length;
  const areaLeft = 40;
  const areaWidth = width - areaLeft * 2;
  const colStep = areaWidth / colCount;
  const blockW = 54;
  const blockH = 9;
  const blockGap = 3.5;
  const baseY = 192;

  let fontText = 'stats gh api Sample data';
  const towers = metrics
    .map((m, colIdx) => {
      const val = Number(m.value || 0);
      const valText = formatNumber(val);
      fontText += m.label + valText;

      const blocks = val <= 0 ? 1 : Math.min(9, Math.max(2, Math.round(Math.log10(val + 1) * 3.0)));
      const cx = areaLeft + colIdx * colStep + colStep / 2;
      const bx = cx - blockW / 2;

      const blockRects = Array.from({ length: blocks }, (_, rowIdx) => {
        const by = baseY - (rowIdx + 1) * blockH - rowIdx * blockGap;
        const levelIdx = val <= 0 ? 0 : Math.min(4, 1 + Math.floor((rowIdx / Math.max(1, blocks - 1)) * 3.99));
        const fill = p.levels[levelIdx];
        const delay = (colIdx * 0.14 + rowIdx * 0.055).toFixed(2);
        return `<rect class="bar" style="animation-delay: ${delay}s;" x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${blockW}" height="${blockH}" rx="2.5" fill="${fill}"/>`;
      }).join('\n      ');

      const topY = baseY - blocks * blockH - (blocks - 1) * blockGap - 8;
      const numDelay = (colIdx * 0.14 + blocks * 0.055).toFixed(2);

      return `<g>
      ${blockRects}
      <text class="fade stat-num mono" style="animation-delay: ${numDelay}s;" x="${cx.toFixed(1)}" y="${topY.toFixed(1)}" text-anchor="middle">${esc(valText)}</text>
      <text class="mono stat-lbl" x="${cx.toFixed(1)}" y="216" text-anchor="middle">${esc(m.label)}</text>
    </g>`;
    })
    .join('\n    ');

  const extraCss = `
    @keyframes dropBlock {
      0%, 2% { opacity: 0; transform: translateY(-12px); }
      11%, 90% { opacity: 1; transform: translateY(0); }
      95%, 100% { opacity: 0; transform: translateY(-6px); }
    }
    @keyframes numFade {
      0%, 5% { opacity: 0; }
      14%, 90% { opacity: 1; }
      95%, 100% { opacity: 0; }
    }
    .bar { animation: dropBlock ${CYCLE} cubic-bezier(0.22, 1, 0.36, 1) infinite; }
    .fade { animation: numFade ${CYCLE} ease-out infinite; }
    .stat-num { font-size: 13.5px; font-weight: 700; fill: ${p.text}; }
    .stat-lbl { font-size: 12px; font-weight: 400; fill: ${p.muted}; }
  `;

  const body = `
  <rect x="30" y="22" width="11" height="11" rx="2.5" fill="${p.bright}"/>
  <text x="50" y="33" class="mono title">stats</text>
  <text x="114" y="33" class="mono muted">gh api</text>
  ${data.isSample ? sampleBadge(p, width - 26, 17) : ''}
  <g>
    ${towers}
  </g>`;

  return wrapCard({
    width,
    height,
    palette: p,
    label: 'GitHub Stats',
    textForFont: fontText,
    extraCss,
    body
  });
}

export async function renderLanguagesCard(data, mode) {
  const p = PALETTES[mode];
  const width = 630;
  const height = 238;
  const langs = data.languages?.length
    ? data.languages
    : [{ name: 'No public code', pct: 100 }];

  const cells = [];
  langs.forEach((lang, langIdx) => {
    const color = langs.length === 1 && lang.name === 'No public code'
      ? p.levels[0]
      : p.langColors[langIdx % p.langColors.length];
    for (let i = 0; i < lang.pct && cells.length < 100; i += 1) {
      cells.push(color);
    }
  });
  while (cells.length < 100) {
    cells.push(p.levels[0]);
  }

  const gX0 = 32;
  const gY0 = 58;
  const cell = 13;
  const gap = 3;
  const step = cell + gap;

  const waveCss = Array.from({ length: 25 }, (_, i) => {
    const d = (i * 0.05).toFixed(3);
    return `.lw${i} { animation-delay: ${d}s; }`;
  }).join('\n    ');

  const gridRects = cells
    .map((color, idx) => {
      const r = Math.floor(idx / 10);
      const c = idx % 10;
      const x = gX0 + c * step;
      const y = gY0 + r * step;
      const wave = Math.min(24, Math.floor((idx / 100) * 25));
      return `<rect class="pop lw${wave}" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${color}"/>`;
    })
    .join('\n    ');

  let fontText = 'languages 100 squares Sample data';
  const legendRows = langs
    .map((lang, idx) => {
      const y = 74 + idx * 30;
      const color = langs.length === 1 && lang.name === 'No public code'
        ? p.levels[0]
        : p.langColors[idx % p.langColors.length];
      const pctText = `${lang.pct}%`;
      fontText += lang.name + pctText;
      const delay = (0.14 + idx * 0.13).toFixed(2);
      return `<g class="fade" style="animation-delay: ${delay}s;">
      <rect x="234" y="${y - 11}" width="12" height="12" rx="3" fill="${color}"/>
      <text x="256" y="${y}" class="mono lang-name">${esc(lang.name)}</text>
      <text x="598" y="${y}" text-anchor="end" class="mono muted">${esc(pctText)}</text>
    </g>`;
    })
    .join('\n    ');

  const extraCss = `
    @keyframes popSq {
      0%, 2% { opacity: 0; transform: scale(0.45); }
      10%, 90% { opacity: 1; transform: scale(1); }
      95%, 100% { opacity: 0; transform: scale(0.45); }
    }
    @keyframes fadeRow {
      0%, 3% { opacity: 0; }
      12%, 90% { opacity: 1; }
      95%, 100% { opacity: 0; }
    }
    .pop {
      transform-box: fill-box;
      transform-origin: center;
      animation: popSq ${CYCLE} cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    .fade { animation: fadeRow ${CYCLE} ease-out infinite; }
    .lang-name { font-size: 13.5px; font-weight: 700; fill: ${p.text}; }
    ${waveCss}
  `;

  const body = `
  <rect x="30" y="22" width="11" height="11" rx="2.5" fill="${p.bright}"/>
  <text x="50" y="33" class="mono title">languages</text>
  <text x="156" y="33" class="mono muted">100 squares</text>
  ${data.isSample ? sampleBadge(p, width - 26, 17) : ''}
  <g>
    ${gridRects}
  </g>
  <g>
    ${legendRows}
  </g>`;

  return wrapCard({
    width,
    height,
    palette: p,
    label: 'Languages distribution',
    textForFont: fontText,
    extraCss,
    body
  });
}

function getLevel(count, maxCount) {
  if (!count || count <= 0) return 0;
  if (maxCount <= 4) return Math.min(4, count);
  const ratio = count / maxCount;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}

export async function renderStreakCard(data, mode) {
  const p = PALETTES[mode];
  const width = 1280;
  const height = 214;
  const weeks = (data.calendar || []).slice(-53);
  const longestSet = new Map();
  (data.streaks?.longestDates || []).forEach((date, idx) => longestSet.set(date, idx));

  const maxCount = Math.max(1, ...weeks.flat().map((d) => d.count || 0));

  const cell = 11;
  const gap = 3;
  const step = cell + gap;
  const x0 = 34;
  const y0 = 56;

  const waveCss = Array.from({ length: 24 }, (_, i) => {
    const d = (i * 0.04).toFixed(3);
    return `.sw${i} { animation-delay: ${d}s; }`;
  }).join('\n    ');

  const dayRects = [];
  weeks.forEach((week, wIdx) => {
    week.forEach((day) => {
      const x = (x0 + wIdx * step).toFixed(1);
      const y = (y0 + (day.weekday ?? 0) * step).toFixed(1);
      const lvl = getLevel(day.count, maxCount);
      const wave = Math.min(23, Math.floor((wIdx / Math.max(1, weeks.length)) * 24));
      const streakOrder = longestSet.get(day.date);

      if (streakOrder !== undefined) {
        const sDelay = (1.0 + Math.min(streakOrder, 40) * 0.05).toFixed(2);
        dayRects.push(
          `<rect class="streak-hi" style="animation-delay: ${sDelay}s; --base:${p.levels[lvl]};" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${p.bright}" stroke="${p.text}" stroke-width="0.7"/>`
        );
      } else {
        dayRects.push(
          `<rect class="pop sw${wave}" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${p.levels[lvl]}"/>`
        );
      }
    });
  });

  const s = data.streaks || {};
  const totalStr = formatNumber(s.totalContributions || 0);
  const longestNum = `${s.longestStreak || 0} days`;
  const longestRange = s.longestStart ? `${formatShortDate(s.longestStart)} - ${formatShortDate(s.longestEnd)}` : 'No streak yet';
  const currentNum = `${s.currentStreak || 0} days`;
  const currentRange = s.currentStart ? `${formatShortDate(s.currentStart)} - ${formatShortDate(s.currentEnd)}` : 'Start today';

  const statsBlocks = [
    { title: 'Total Contributions', value: totalStr, sub: 'past 12 months' },
    { title: 'Longest Streak', value: longestNum, sub: longestRange, highlight: true },
    { title: 'Current Streak', value: currentNum, sub: currentRange }
  ];

  let fontText = 'streak 52 weeks Less More Longest streak Sample data';
  const rightBoxes = statsBlocks
    .map((box, idx) => {
      const by = 54 + idx * 46;
      fontText += box.title + box.value + box.sub;
      return `<g class="fade" style="animation-delay: ${(0.22 + idx * 0.14).toFixed(2)}s;">
      <rect x="820" y="${by}" width="426" height="40" rx="8" fill="${p.surface}" stroke="${box.highlight ? p.accent : p.border}" stroke-width="${box.highlight ? 1.5 : 1}"/>
      <text x="834" y="${by + 17}" class="mono box-title">${esc(box.title)}</text>
      <text x="834" y="${by + 32}" class="mono muted-sm">${esc(box.sub)}</text>
      <text x="1232" y="${by + 25}" text-anchor="end" class="mono ${box.highlight ? 'box-val-hi' : 'box-val'}">${esc(box.value)}</text>
    </g>`;
    })
    .join('\n    ');

  const legendSquares = p.levels
    .map((col, idx) => `<rect x="${76 + idx * 15}" y="176" width="11" height="11" rx="2.5" fill="${col}"/>`)
    .join('\n    ');

  const extraCss = `
    @keyframes popDay {
      0%, 2% { opacity: 0; transform: scale(0.5); }
      10%, 90% { opacity: 1; transform: scale(1); }
      95%, 100% { opacity: 0; transform: scale(0.5); }
    }
    @keyframes streakLight {
      0%, 3% { opacity: 0; fill: var(--base); stroke-opacity: 0; }
      9% { opacity: 1; fill: var(--base); stroke-opacity: 0; transform: scale(1); }
      16% { opacity: 1; fill: ${p.sheen}; stroke-opacity: 1; transform: scale(1.16); }
      24%, 90% { opacity: 1; fill: ${p.bright}; stroke-opacity: 1; transform: scale(1); }
      95%, 100% { opacity: 0; fill: ${p.bright}; stroke-opacity: 0; }
    }
    @keyframes fadeBox {
      0%, 4% { opacity: 0; transform: translateX(8px); }
      14%, 90% { opacity: 1; transform: translateX(0); }
      95%, 100% { opacity: 0; transform: translateX(4px); }
    }
    .pop {
      transform-box: fill-box;
      transform-origin: center;
      animation: popDay ${CYCLE} ease-out infinite;
    }
    .streak-hi {
      transform-box: fill-box;
      transform-origin: center;
      animation: streakLight ${CYCLE} ease-out infinite;
    }
    .fade { animation: fadeBox ${CYCLE} ease-out infinite; }
    .box-title { font-size: 11.5px; font-weight: 700; fill: ${p.text}; }
    .muted-sm { font-size: 10.5px; font-weight: 400; fill: ${p.muted}; }
    .box-val { font-size: 15.5px; font-weight: 700; fill: ${p.text}; }
    .box-val-hi { font-size: 15.5px; font-weight: 700; fill: ${p.bright}; }
    ${waveCss}
  `;

  const body = `
  <rect x="34" y="22" width="11" height="11" rx="2.5" fill="${p.bright}"/>
  <text x="54" y="33" class="mono title">streak</text>
  <text x="130" y="33" class="mono muted">${weeks.length} weeks</text>
  ${data.isSample ? sampleBadge(p, width - 34, 17) : ''}
  <g>
    ${dayRects.join('\n    ')}
  </g>
  <g>
    <text x="34" y="186" class="mono muted-sm">Less</text>
    ${legendSquares}
    <text x="158" y="186" class="mono muted-sm">More</text>
    <rect x="206" y="176" width="11" height="11" rx="2.5" fill="${p.bright}" stroke="${p.text}" stroke-width="0.7"/>
    <text x="224" y="186" class="mono muted-sm">Longest streak</text>
  </g>
  <g>
    ${rightBoxes}
  </g>`;

  return wrapCard({
    width,
    height,
    palette: p,
    label: 'Contribution streak',
    textForFont: fontText,
    extraCss,
    body
  });
}

export async function renderProjectsHeadingCard(config, mode) {
  const p = PALETTES[mode];
  const width = 1280;
  const height = 46;
  const count = (config.projects || []).length;
  const cmd = `ls ~/projects | head -n ${count}`;

  const extraCss = `
    @keyframes headFade {
      0%, 2% { opacity: 0.35; }
      10%, 90% { opacity: 1; }
      95%, 100% { opacity: 0.35; }
    }
    .fade { animation: headFade ${CYCLE} ease-out infinite; }
  `;

  const body = `
  <g class="fade">
    <rect x="34" y="18" width="11" height="11" rx="2.5" fill="${p.bright}"/>
    <text x="54" y="29" class="mono title">projects</text>
    <text x="148" y="29" class="mono muted">${esc(cmd)}</text>
  </g>`;

  return wrapCard({
    width,
    height,
    palette: p,
    label: 'Projects heading',
    textForFont: `projects ${cmd}`,
    extraCss,
    body
  });
}

export async function renderProjectCard(project, index, mode) {
  const p = PALETTES[mode];
  const width = 630;
  const height = 156;
  const descLines = wrapText(project.description || '', 58, 2);
  const tags = (project.tags || []).slice(0, 3);

  let fontText = `${project.name}${project.language}${descLines.join('')}↗`;
  let tagX = 598;
  const tagNodes = [...tags]
    .reverse()
    .map((tag) => {
      fontText += tag;
      const w = Math.max(50, tag.length * 7.6 + 18);
      tagX -= w;
      const node = `<g>
      <rect x="${tagX}" y="114" width="${w}" height="22" rx="5" fill="${p.pillBg}" stroke="${p.border}" stroke-width="1"/>
      <text x="${tagX + w / 2}" y="129" text-anchor="middle" class="mono tag-txt">${esc(tag)}</text>
    </g>`;
      tagX -= 7;
      return node;
    })
    .join('\n    ');

  const descSvg = descLines
    .map((line, i) => `<text x="30" y="${72 + i * 20}" class="mono desc">${esc(line)}</text>`)
    .join('\n    ');

  const meterSquares = [1, 2, 3, 4]
    .map((lvl, idx) => {
      const mx = 514 + idx * 13;
      const mDelay = (index * 0.12 + idx * 0.09).toFixed(2);
      return `<rect class="pop" style="animation-delay: ${mDelay}s; transform-box: fill-box; transform-origin: center;" x="${mx}" y="26" width="9" height="9" rx="2" fill="${p.levels[lvl]}"/>`;
    })
    .join('\n    ');

  const extraCss = `
    @keyframes sqPulse {
      0%, 2% { opacity: 0.25; transform: scale(0.65); }
      12%, 90% { opacity: 1; transform: scale(1); }
      95%, 100% { opacity: 0.25; transform: scale(0.65); }
    }
    .pop { animation: sqPulse ${CYCLE} ease-out infinite; }
    .proj-name { font-size: 17px; font-weight: 700; fill: ${p.text}; }
    .desc { font-size: 13px; font-weight: 400; fill: ${p.muted}; }
    .lang { font-size: 12px; font-weight: 700; fill: ${p.text}; }
    .tag-txt { font-size: 10.5px; font-weight: 700; fill: ${p.muted}; }
    .arrow { font-size: 16px; font-weight: 700; fill: ${p.bright}; }
  `;

  const body = `
  <g>
    ${renderIconSvg('repo', { x: 30, y: 21, size: 19, color: p.bright })}
    <text x="58" y="36" class="mono proj-name">${esc(project.name)}</text>
    ${meterSquares}
    <text x="598" y="36" text-anchor="end" class="mono arrow">↗</text>
    ${descSvg}
    <rect x="30" y="120" width="11" height="11" rx="2.5" fill="${p.bright}"/>
    <text x="48" y="130" class="mono lang">${esc(project.language || 'Code')}</text>
    ${tagNodes}
  </g>`;

  return wrapCard({
    width,
    height,
    palette: p,
    label: `Project ${project.name}`,
    textForFont: fontText,
    extraCss,
    body
  });
}

export async function renderLinkCard(link, index, mode) {
  const p = PALETTES[mode];
  const width = 296;
  const height = 68;
  const delay = (index * 0.14).toFixed(2);
  const handle = link.handle.length > 26 ? link.handle.slice(0, 24) + '…' : link.handle;
  const handleSize = handle.length > 18 ? 10.5 : 11.5;

  const extraCss = `
    @keyframes badgePulse {
      0%, 2% { transform: scale(0.88); opacity: 0.7; }
      12%, 90% { transform: scale(1); opacity: 1; }
      95%, 100% { transform: scale(0.88); opacity: 0.7; }
    }
    .badge-anim {
      transform-box: fill-box;
      transform-origin: center;
      animation: badgePulse ${CYCLE} ease-out infinite;
      animation-delay: ${delay}s;
    }
    .lnk-name { font-size: 14.5px; font-weight: 700; fill: ${p.text}; }
    .lnk-sub { font-size: ${handleSize}px; font-weight: 400; fill: ${p.muted}; }
  `;

  const body = `
  <g>
    <g class="badge-anim">
      <rect x="14" y="14" width="40" height="40" rx="9" fill="${p.pillBg}" stroke="${p.border}" stroke-width="1"/>
      ${renderIconSvg(link.icon, { x: 24, y: 24, size: 20, color: p.bright })}
    </g>
    <text x="66" y="31" class="mono lnk-name">${esc(link.name)}</text>
    <text x="66" y="48" class="mono lnk-sub">${esc(handle)}</text>
  </g>`;

  return wrapCard({
    width,
    height,
    palette: p,
    label: `${link.name} link`,
    textForFont: `${link.name}${handle}`,
    extraCss,
    body
  });
}

export async function renderFooterCard(config, mode) {
  const p = PALETTES[mode];
  const width = 1280;
  const height = 94;
  const cmd = config.footer?.command || 'git push origin main';
  const status = config.footer?.status || 'Everything up-to-date';
  const totalSquares = 52;
  const sqSize = 15;
  const sqGap = 5.5;
  const x0 = 34;
  const y0 = 54;

  const sqCss = Array.from({ length: totalSquares }, (_, i) => {
    const startPct = 6 + (i / totalSquares) * 26;
    const endPct = Math.min(35, startPct + 2.5);
    const fill = i === totalSquares - 1 ? p.bright : p.levels[Math.min(4, 1 + Math.floor((i / totalSquares) * 3.5))];
    return `@keyframes pf${i} {
      0%, ${startPct.toFixed(1)}% { fill: ${p.levels[0]}; opacity: 0.7; }
      ${endPct.toFixed(1)}%, 90% { fill: ${fill}; opacity: 1; }
      95%, 100% { fill: ${p.levels[0]}; opacity: 0.7; }
    }
    .pfs${i} { animation: pf${i} ${CYCLE} linear infinite; }`;
  }).join('\n    ');

  const squares = Array.from({ length: totalSquares }, (_, i) => {
    const x = x0 + i * (sqSize + sqGap);
    const finalFill = i === totalSquares - 1 ? p.bright : p.levels[Math.min(4, 1 + Math.floor((i / totalSquares) * 3.5))];
    return `<rect class="prog-sq pfs${i}" x="${x.toFixed(1)}" y="${y0}" width="${sqSize}" height="${sqSize}" rx="3.5" fill="${finalFill}"/>`;
  }).join('\n    ');

  const extraCss = `
    @keyframes statusPop {
      0%, 31% { opacity: 0; }
      36%, 90% { opacity: 1; }
      95%, 100% { opacity: 0; }
    }
    .status-done { animation: statusPop ${CYCLE} ease-out infinite; }
    .prompt { font-size: 14.5px; font-weight: 700; fill: ${p.bright}; }
    .cmd { font-size: 14.5px; font-weight: 400; fill: ${p.text}; }
    .ok { font-size: 13.5px; font-weight: 700; fill: ${p.bright}; }
    ${sqCss}
  `;

  const body = `
  <text x="34" y="34" class="mono prompt">$</text>
  <text x="52" y="34" class="mono cmd">${esc(cmd)}</text>
  <text x="1246" y="34" text-anchor="end" class="mono ok status-done">${esc(status)}</text>
  <g>
    ${squares}
  </g>
  <text x="1246" y="66" text-anchor="end" class="mono ok status-done">100%</text>`;

  return wrapCard({
    width,
    height,
    palette: p,
    label: 'Git push footer',
    textForFont: `$ ${cmd} ${status} 100%`,
    extraCss,
    body
  });
}
