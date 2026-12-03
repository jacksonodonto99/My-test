// Simulação no iPhone (SE, 16, 16 Pro Max) com Playwright/Chromium: tamanho de tela, toque e user agent do Safari.
// Uso: dentro de prototipo/, rode 'python3 -m http.server 8765' e depois 'node testes/simulacao-ios.js <pasta-de-saida>'.
// Gera capturas e verifica rolagem lateral, campos com fonte < 16px (zoom do Safari) e alvos de toque < 40px.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2];
const MODELOS = ['iPhone SE (3rd gen)', 'iPhone 16', 'iPhone 16 Pro Max'];
const relatorio = {};

async function abrir(b, nome, esquema = 'light') {
  const d = { ...devices[nome] }; delete d.defaultBrowserType;
  const ctx = await b.newContext({ ...d, deviceScaleFactor: 2, colorScheme: esquema, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  await ctx.addInitScript(() => {
    const fixo = new Date(2026, 11, 3, 14, 40).getTime(); const D = Date;
    class F extends D { constructor(...a) { super(...(a.length ? a : [fixo])); } static now() { return fixo; } }
    window.Date = F;
  });
  const page = await ctx.newPage();
  page.erros = [];
  page.on('pageerror', e => page.erros.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) page.erros.push(m.text()); });
  await page.route('**/index.html', r => r.fulfill({ contentType: 'text/html',
    body: `<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>[hidden]{display:none!important}</style></head><body>${fs.readFileSync('index.html', 'utf8')}</body></html>` }));
  await page.goto('http://localhost:8765/index.html');
  await page.waitForTimeout(500);
  return { ctx, page };
}

async function checar(page, tela, modelo) {
  const r = await page.evaluate(() => {
    const vis = (el) => { const s = getComputedStyle(el); const b = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && b.width > 0 && b.height > 0 && b.bottom > 0 && b.top < innerHeight; };
    const pequenos = [...document.querySelectorAll('button, input, select, label.dia-atual, summary')]
      .filter(vis).filter(el => !el.classList.contains('painel-fundo') && !el.classList.contains('cartao'))
      .map(el => { const b = el.getBoundingClientRect(); return { el: (el.className || el.tagName) + ' ' + (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 20), w: Math.round(b.width), h: Math.round(b.height) }; })
      .filter(x => x.h < 40 || x.w < 40);
    const fontesPequenas = [...document.querySelectorAll('input, select, textarea')].filter(vis)
      .map(el => parseFloat(getComputedStyle(el).fontSize)).filter(f => f < 16);
    return { largura: document.documentElement.scrollWidth, tela: innerWidth, pequenos, fontesPequenas: fontesPequenas.length };
  });
  (relatorio[modelo] ||= {})[tela] = { ...r, transbordo: r.largura > r.tela, erros: page.erros.slice() };
}

(async () => {
  const b = await chromium.launch();
  for (const m of MODELOS) {
    const slug = m.replace(/[^a-z0-9]+/gi, '-').toLowerCase().replace(/-$/, '');
    const { ctx, page } = await abrir(b, m);
    await checar(page, 'entrada', m);
    if (m === 'iPhone 16') await page.screenshot({ path: `${OUT}/${slug}-1-entrada.png` });
    await page.click('[data-id="u-recepcao"]'); await page.waitForTimeout(500);
    await checar(page, 'folha', m);
    await page.screenshot({ path: `${OUT}/${slug}-2-folha.png` });
    if (m === 'iPhone 16') {
      await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(150);
      await page.screenshot({ path: `${OUT}/${slug}-2b-topo.png` });
      // marcar: Laura às 16:30 cai em sala ocupada
      await page.click('.fab'); await page.waitForTimeout(250);
      await page.fill('#f-paciente', 'Joana');
      await page.selectOption('#f-prof', 'p-laura');
      await page.selectOption('#f-inicio', '960'); await page.waitForTimeout(200);
      await checar(page, 'marcar', m);
      await page.screenshot({ path: `${OUT}/${slug}-3-marcar.png` });
      await page.selectOption('#f-inicio', '1080'); await page.waitForTimeout(200);
      await page.click('[data-adicionar-parte]'); await page.fill('.parte[data-i="0"] input', '500');
      await page.click('[data-adicionar-parte]'); await page.fill('.parte[data-i="1"] input', '2.000');
      await page.selectOption('.parte[data-i="1"] select[data-campo="parcelas"]', '10');
      await page.evaluate(() => document.querySelector('.painel-caixa').scrollTo(0, 9999)); await page.waitForTimeout(150);
      await page.screenshot({ path: `${OUT}/${slug}-4-pagamento.png` });
      await page.click('#form-consulta button[type=submit]'); await page.waitForTimeout(300);
      relatorio[m].marcou = await page.textContent('#aviso');
      // detalhe da Ana com pagamento
      await page.click('.cartao[aria-label^="Ana"]'); await page.waitForTimeout(250);
      await checar(page, 'detalhe', m);
      await page.screenshot({ path: `${OUT}/${slug}-5-detalhe.png` });
      await page.click('.fechar');
      // visão do Dr. Jackson: só vê consulta da Laura
      await page.click('[data-acao="menu"]'); await page.click('[data-acao="sair"]');
      await page.click('[data-id="u-jackson"]'); await page.waitForTimeout(400);
      await page.click('[data-acao="filtro"][data-v="1"]'); await page.waitForTimeout(200);
      await page.screenshot({ path: `${OUT}/${slug}-6-minha-agenda.png` });
      await page.click('.cartao[aria-label^="Beatriz"]'); await page.waitForTimeout(250);
      await page.screenshot({ path: `${OUT}/${slug}-7-jackson-ve-laura.png` });
      await page.click('.fechar');
      await page.click('[data-acao="bloquear"]'); await page.waitForTimeout(250);
      await checar(page, 'bloqueio', m);
      await page.screenshot({ path: `${OUT}/${slug}-8-bloqueio.png` });
    }
    await ctx.close();
  }
  // modo escuro do iOS
  const { ctx, page } = await abrir(b, 'iPhone 16', 'dark');
  await page.click('[data-id="u-laura"]'); await page.waitForTimeout(500);
  await checar(page, 'escuro', 'iPhone 16 (escuro)');
  await page.screenshot({ path: `${OUT}/iphone-16-9-escuro.png` });
  await ctx.close();
  await b.close();
  console.log(JSON.stringify(relatorio, null, 1));
})();
