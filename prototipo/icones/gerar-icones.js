// Gera os ícones do app (dentinhos nas cores dos dentistas). Rodar de prototipo/: node icones/gerar-icones.js icones
const { chromium } = require('playwright');
const svg = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#5b47e0"/>
<g transform="translate(${pad} ${pad}) scale(${(512 - 2 * pad) / 512})">
<rect x="96" y="120" width="320" height="300" rx="56" fill="#fff"/>
<rect x="96" y="120" width="320" height="86" rx="40" fill="#e3ddff"/><rect x="96" y="170" width="320" height="36" fill="#e3ddff"/>
<rect x="160" y="84" width="34" height="76" rx="17" fill="#fff"/><rect x="318" y="84" width="34" height="76" rx="17" fill="#fff"/>
<path transform="translate(146 240)" d="M10 9C9 2 21-1 31 5C41-1 53 2 52 9C54 22 50 31 47 41C45 51 44 61 39 61C34 61 35 45 31 45C27 45 28 61 23 61C18 61 17 51 15 41C12 31 8 22 10 9Z" fill="#16a34a"/><path transform="translate(225 240)" d="M10 9C9 2 21-1 31 5C41-1 53 2 52 9C54 22 50 31 47 41C45 51 44 61 39 61C34 61 35 45 31 45C27 45 28 61 23 61C18 61 17 51 15 41C12 31 8 22 10 9Z" fill="#5b47e0"/><path transform="translate(304 240)" d="M10 9C9 2 21-1 31 5C41-1 53 2 52 9C54 22 50 31 47 41C45 51 44 61 39 61C34 61 35 45 31 45C27 45 28 61 23 61C18 61 17 51 15 41C12 31 8 22 10 9Z" fill="#e0297a"/><path transform="translate(146 322)" d="M10 9C9 2 21-1 31 5C41-1 53 2 52 9C54 22 50 31 47 41C45 51 44 61 39 61C34 61 35 45 31 45C27 45 28 61 23 61C18 61 17 51 15 41C12 31 8 22 10 9Z" fill="#2563eb"/><path transform="translate(225 322)" d="M10 9C9 2 21-1 31 5C41-1 53 2 52 9C54 22 50 31 47 41C45 51 44 61 39 61C34 61 35 45 31 45C27 45 28 61 23 61C18 61 17 51 15 41C12 31 8 22 10 9Z" fill="#f97316"/></g></svg>`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  for (const [nome, tam, pad] of [['icone-192.png', 192, 0], ['icone-512.png', 512, 0], ['icone-512-maskable.png', 512, 60], ['apple-touch-icon.png', 180, 0]]) {
    await p.setViewportSize({ width: tam, height: tam });
    await p.setContent(`<style>*{margin:0}svg{display:block;width:${tam}px;height:${tam}px}</style>${svg(pad)}`);
    await p.screenshot({ path: process.argv[2] + '/' + nome });
  }
  await b.close();
})();
