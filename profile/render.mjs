import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  renderAboutCard,
  renderFooterCard,
  renderHeaderCard,
  renderLanguagesCard,
  renderLinkCard,
  renderProjectCard,
  renderProjectsHeadingCard,
  renderStackCard,
  renderStatsCard,
  renderStreakCard
} from './lib/cards.mjs';
import { getSampleData } from './lib/palette.mjs';
import { samplePortraitGrid } from './lib/portrait.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT, 'profile', 'config.json');
const DATA_PATH = path.join(ROOT, 'profile', 'data', 'github.json');
const CARDS_DIR = path.join(ROOT, 'profile', 'cards');
const README_PATH = path.join(ROOT, 'README.md');
const PREVIEW_PATH = path.join(ROOT, 'profile', 'preview.html');

async function loadGithubData() {
  try {
    const raw = await readFile(DATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      isSample: false,
      ...parsed
    };
  } catch {
    return getSampleData();
  }
}

function pictureTag(name, alt, width) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg"><img src="profile/cards/${name}-dark.svg" alt="${alt}" width="${width}"></picture>`;
}

function buildReadme(config) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const projectPairs = [];
  for (let i = 0; i < projects.length; i += 2) {
    const row = projects.slice(i, i + 2).map((proj, offset) => {
      const idx = i + offset + 1;
      return `<a href="${proj.url}">${pictureTag(`project-${idx}`, `${proj.name} — ${proj.description}`, '49%')}</a>`;
    });
    projectPairs.push(`<p align="center">\n  ${row.join('&nbsp;\n  ')}\n</p>`);
  }

  const linkItems = links.map((link, idx) =>
    `<a href="${link.url}">${pictureTag(`link-${idx + 1}`, `${link.name}: ${link.handle}`, '23%')}</a>`
  );

  return `<p align="center">
  ${pictureTag('header', `${config.displayName} — ${config.role}`, '100%')}
</p>

<p align="center">
  ${pictureTag('about', `About ${config.displayName} as a git log graph`, '100%')}
</p>

<p align="center">
  ${pictureTag('stack', `${config.displayName} tech stack`, '100%')}
</p>

<p align="center">
  ${pictureTag('stats', `${config.username} GitHub statistics`, '49%')}&nbsp;
  ${pictureTag('languages', `${config.username} language breakdown`, '49%')}
</p>

<p align="center">
  ${pictureTag('streak', `${config.username} contribution calendar and streaks`, '100%')}
</p>

<p align="center">
  ${pictureTag('projects-heading', 'Featured projects', '100%')}
</p>

${projectPairs.join('\n\n')}

<p align="center">
  ${linkItems.join('&nbsp;\n  ')}
</p>

<p align="center">
  ${pictureTag('footer', 'git push origin main — Everything up-to-date', '100%')}
</p>
`;
}

function buildPreviewHtml(config) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const stackHtml = (mode) => `
    <div class="col ${mode}">
      <div class="mode-label">${mode.toUpperCase()} MODE</div>
      <div class="readme-sheet">
        <div class="row"><img src="./cards/header-${mode}.svg" alt="header" style="width:100%"/></div>
        <div class="row"><img src="./cards/about-${mode}.svg" alt="about" style="width:100%"/></div>
        <div class="row"><img src="./cards/stack-${mode}.svg" alt="stack" style="width:100%"/></div>
        <div class="row pair">
          <img src="./cards/stats-${mode}.svg" alt="stats" style="width:49%"/>
          <img src="./cards/languages-${mode}.svg" alt="languages" style="width:49%"/>
        </div>
        <div class="row"><img src="./cards/streak-${mode}.svg" alt="streak" style="width:100%"/></div>
        <div class="row"><img src="./cards/projects-heading-${mode}.svg" alt="projects" style="width:100%"/></div>
        <div class="row pair">
          ${projects.slice(0, 2).map((p, i) => `<a href="${p.url}" style="width:49%"><img src="./cards/project-${i + 1}-${mode}.svg" alt="${p.name}" style="width:100%"/></a>`).join('')}
        </div>
        <div class="row pair">
          ${projects.slice(2, 4).map((p, i) => `<a href="${p.url}" style="width:49%"><img src="./cards/project-${i + 3}-${mode}.svg" alt="${p.name}" style="width:100%"/></a>`).join('')}
        </div>
        <div class="row links">
          ${links.map((l, i) => `<a href="${l.url}" style="width:23.5%"><img src="./cards/link-${i + 1}-${mode}.svg" alt="${l.name}" style="width:100%"/></a>`).join('')}
        </div>
        <div class="row"><img src="./cards/footer-${mode}.svg" alt="footer" style="width:100%"/></div>
      </div>
    </div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${config.username} — GitHub README Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      background: #09090b;
      color: #e4e4e7;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    h1 { text-align: center; font-size: 16px; margin: 0 0 20px; color: #a1a1aa; }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(700px, 1fr));
      gap: 22px;
      max-width: 1620px;
      margin: 0 auto;
    }
    .col {
      padding: 16px;
      border-radius: 14px;
    }
    .col.dark { background: #0d1117; border: 1px solid #30363d; }
    .col.light { background: #ffffff; border: 1px solid #d0d7de; color: #1f2328; }
    .mode-label { font-size: 11px; font-weight: 700; margin-bottom: 10px; letter-spacing: 0.08em; }
    .readme-sheet {
      max-width: 760px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .row { display: block; line-height: 0; }
    .pair { display: flex; justify-content: space-between; align-items: stretch; }
    .links { display: flex; justify-content: space-between; align-items: center; }
    img { display: block; height: auto; border-radius: 0; }
  </style>
</head>
<body>
  <h1>GitHub README Preview (${config.username} · Compact 760px view)</h1>
  <div class="grid">
    ${stackHtml('dark')}
    ${stackHtml('light')}
  </div>
</body>
</html>
`;
}

async function main() {
  const config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));
  const data = await loadGithubData();
  const avatarPath = path.join(ROOT, config.avatar);
  const portrait = await samplePortraitGrid(avatarPath, 120, 160, 12);

  await mkdir(CARDS_DIR, { recursive: true });

  const tasks = [];
  for (const mode of ['dark', 'light']) {
    tasks.push(['header', renderHeaderCard(config, portrait, mode), mode]);
    tasks.push(['about', renderAboutCard(config, mode), mode]);
    tasks.push(['stack', renderStackCard(config, mode), mode]);
    tasks.push(['stats', renderStatsCard(data, mode), mode]);
    tasks.push(['languages', renderLanguagesCard(data, mode), mode]);
    tasks.push(['streak', renderStreakCard(data, mode), mode]);
    tasks.push(['projects-heading', renderProjectsHeadingCard(config, mode), mode]);

    (config.projects || []).slice(0, 4).forEach((proj, idx) => {
      tasks.push([`project-${idx + 1}`, renderProjectCard(proj, idx, mode), mode]);
    });

    (config.links || []).slice(0, 4).forEach((link, idx) => {
      tasks.push([`link-${idx + 1}`, renderLinkCard(link, idx, mode), mode]);
    });

    tasks.push(['footer', renderFooterCard(config, mode), mode]);
  }

  const rendered = await Promise.all(
    tasks.map(async ([name, promise, mode]) => ({
      file: `${name}-${mode}.svg`,
      svg: await promise
    }))
  );

  await Promise.all(
    rendered.map(({ file, svg }) => writeFile(path.join(CARDS_DIR, file), svg, 'utf8'))
  );

  await writeFile(README_PATH, buildReadme(config), 'utf8');
  await writeFile(PREVIEW_PATH, buildPreviewHtml(config), 'utf8');

  console.log(`Rendered ${rendered.length} SVG cards (${data.isSample ? 'sample data' : 'live GitHub data'}), updated README.md and profile/preview.html.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
