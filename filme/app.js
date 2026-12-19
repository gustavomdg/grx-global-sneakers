'use strict';
// Global Sneakers v2: cada tênis foi filmado em 360° (48 quadros) no Blender. A página só escolhe o quadro.
const $ = id => document.getElementById(id);
const Q = 48, PRECO = 899.9;
const MODELOS = [
  ['Brasa 01', '#ff5020', 'Cabedal em ondas e amortecimento de ar à vista. Corrida leve, do treino à rua.'],
  ['Trilha 02', '#23533d', 'Cano alto em couro com tira de ajuste. Clássico de quadra com sola costurada.'],
  ['Órbita 03', '#1656ca', 'Corredor de malha respirável com entressola de resposta rápida.'],
  ['Leme 04', '#ee9db4', 'Volume esculpido e camadas macias. Conforto de sobra para o dia inteiro.'],
  ['Duna 05', '#443d39', 'Feito para terra e asfalto: solado com cravos e cabedal reforçado.'],
  ['Atlas 06', '#ac1745', 'Retrô de corrida com recortes em camurça e sola de borracha.'],
  ['Vértice 07', '#77706c', 'Cano alto acolchoado e sola de borracha natural. Firme em cada passo.'],
  ['Norte 08', '#eee2d4', 'Minimalista em tom cru. Combina com tudo, do escritório ao fim de semana.'],
  ['Quartzo 09', '#e54020', 'Couro branco com calcanhar em contraste. O tênis de todo dia.'],
  ['Íris 10', '#75aff2', 'Malha em cores vivas, ajuste de meia e entressola leve.']
];
const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const mod = (x, n = 10) => ((x % n) + n) % n;
const pad = n => String(n).padStart(2, '0');
const body = document.body, cv = $('tenis'), ctx = cv.getContext('2d');

let atual = 0, ang = 2, vel = 0, explorar = false, arrastando = null, parado = 0, ultimo = performance.now();
let reduzir = localStorage.getItem('gs-reduzir');
reduzir = reduzir === null ? matchMedia('(prefers-reduced-motion: reduce)').matches : reduzir === '1';
let W, H, movel, dpr, lay, conj, sacola = [], tamanho = null, demoT = [];

// ---------- quadros ----------
const cache = {};           // cache[modelo] = Array(48) de Image (ou null)
function quadro(m, q) {
  const c = cache[m] || (cache[m] = Array(Q).fill(null));
  if (!c[q]) {
    const im = new Image();
    im.decoding = 'async';
    im.src = `img/${conj}/g${pad(m + 1)}_${pad(q)}.webp`;
    // decodifica fora da linha principal; só desenha quadros já prontos
    const fim = () => { im.ok = true; if (m === atual) pedirDesenho(); };
    im.onload = () => (im.decode ? im.decode().then(fim, fim) : fim());
    c[q] = im;
  }
  return c[q];
}
function carregar(m, passo) { const r = []; for (let q = 0; q < Q; q += passo) r.push(quadro(m, q)); return r; }
const pronto = ims => Promise.all(ims.map(im => im.ok ? 1 : new Promise(ok => { im.addEventListener('load', ok, { once: true }); im.addEventListener('error', ok, { once: true }); })));
const ocioso = f => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 200));
let filaFundo = [];
function encherFila() {
  filaFundo = [];
  // atual completo; vizinhos só 1 a cada 4 quadros (o resto chega quando o modelo vira o atual)
  const viz = (movel || H <= 520) ? [1, -1] : [1, -1, 2, -2];
  for (const p of [4, 2, 1]) for (let q = 0; q < Q; q += p) filaFundo.push([atual, q]);
  for (const d of viz) for (let q = 0; q < Q; q += 4) filaFundo.push([mod(atual + d), q]);
}
let filaT;
function iniciarFila(espera = 0) { clearTimeout(filaT); encherFila(); filaT = setTimeout(() => ocioso(trabalharFila), espera); }
function trabalharFila(deadline) {
  let n = 0;
  while (filaFundo.length && n < 4 && (!deadline || deadline.timeRemaining() > 4)) { const [m, q] = filaFundo.shift(); quadro(m, q); n++; }
  if (filaFundo.length) ocioso(trabalharFila);
}

// ---------- desenho ----------
let pedido = false;
function pedirDesenho() { if (!pedido) { pedido = true; requestAnimationFrame(desenhar); } }
function melhor(m, q) {
  const c = cache[m]; if (!c) return null;
  for (let k = 0; k < Q / 2; k++) {
    for (const s of [q + k, q - k]) { const im = c[mod(s, Q)]; if (im && im.ok) return im; }
  }
  return null;
}
function desenhar() {
  pedido = false;
  const q = mod(Math.round(ang), Q), im = melhor(atual, q);
  // mesmo quadro no mesmo tamanho: nada a fazer (o giro lento pede vários desenhos por quadro)
  if (im && im === ultimoIm && cv.width === ultimoW) return;
  ultimoIm = im; ultimoW = cv.width;
  ctx.clearRect(0, 0, cv.width, cv.height);
  if (im) ctx.drawImage(im, 0, 0, cv.width, cv.height);
}
let ultimoIm = null, ultimoW = 0;

// ---------- layout ----------
const VIZ = {
  d: { '-2': [.19, .76, .30, -5, .85, 1.4], '-1': [.345, .635, .44, -3, .97, .5], '1': [.795, .36, .44, -8, .97, .5], '2': [.935, .245, .30, -10, .8, 1.4], '-3': [.03, .9, .2, -4, 0, 2], '3': [1.06, .14, .2, -12, 0, 2] },
  m: { '-2': [.09, .75, .28, -5, .85, 1.2], '-1': [.25, .665, .40, -3, .97, .4], '1': [.77, .4, .40, -8, .97, .4], '2': [.93, .325, .26, -10, .8, 1.2], '-3': [-.05, .82, .2, -4, 0, 2], '3': [1.08, .27, .2, -12, 0, 2] }
};
function medir() {
  W = innerWidth; H = innerHeight;
  movel = H > W;   // celular em pé; deitado usa o layout lado a lado
  dpr = Math.min(devicePixelRatio || 1, movel ? 1.6 : 2);
  let cx, cy, cw;
  if (!explorar) {
    if (movel) { cx = .5 * W; cy = .53 * H; cw = Math.min(.98 * W, .5 * H); }
    else { cx = .565 * W; cy = .5 * H; cw = Math.min(.46 * W, .8 * H); }
  } else {
    if (W > H && H <= 520) { cx = .28 * W; cy = .56 * H; cw = Math.min(.5 * W, .84 * H); }
    else if (movel) { cx = .5 * W; cy = .36 * H; cw = Math.min(1.04 * W, .56 * H); }
    else { cx = .4 * W; cy = .52 * H; cw = Math.min(.6 * W, .96 * H); }
  }
  lay = { cx, cy, cw };
  const novo = cw * dpr > 700 ? 'd' : 'm';
  if (conj && novo !== conj && novo === 'd') { conj = 'd'; for (const k in cache) delete cache[k]; carregar(atual, 4); iniciarFila(); }
  conj = conj || novo;
  body.style.setProperty('--cx', cx + 'px'); body.style.setProperty('--cy', cy + 'px'); body.style.setProperty('--cw', cw + 'px');
  const px = Math.round(Math.min(cw * dpr, conj === 'd' ? 900 : 600));
  if (cv.width !== px) { cv.width = cv.height = px; }
  posicionar();
  pedirDesenho();
}
const minis = [];
function posicionar() {
  const t = VIZ[movel ? 'm' : 'd'];
  minis.forEach((im, i) => {
    let d = mod(i - atual); if (d > 5) d -= 10;
    const v = t[d];
    if (d === 0) {
      im.style.setProperty('--x', lay.cx + 'px'); im.style.setProperty('--y', lay.cy + 'px');
      im.style.setProperty('--w', lay.cw + 'px'); im.style.setProperty('--r', '0deg');
      im.style.setProperty('--o', cv.classList.contains('troca') ? 1 : 0); im.style.setProperty('--f', 'none');
      im.classList.remove('flut');
    } else if (v) {
      im.style.setProperty('--x', v[0] * W + 'px'); im.style.setProperty('--y', v[1] * H + 'px');
      im.style.setProperty('--w', v[2] * lay.cw * (movel ? 1 : 1) + 'px'); im.style.setProperty('--r', v[3] + 'deg');
      im.style.setProperty('--o', v[4]); im.style.setProperty('--f', `blur(${v[5]}px) brightness(.82)`);
      im.classList.toggle('flut', Math.abs(d) <= 2);
      im.style.animationDelay = (-i * 1.3) + 's';
    } else {
      im.style.setProperty('--o', 0); im.style.setProperty('--x', (d < 0 ? -.1 : 1.1) * W + 'px');
      im.style.setProperty('--y', (d < 0 ? .95 : .05) * H + 'px'); im.style.setProperty('--w', .15 * lay.cw + 'px');
    }
  });
}

// ---------- estado ----------
function texto() {
  const [nome] = MODELOS[atual];
  $('nome').textContent = nome; $('num').textContent = pad(atual + 1);
  $('prog').style.width = ((atual + 1) * 10) + '%';
  $('pNome').textContent = nome; $('pPreco').textContent = brl(PRECO); $('pTxt').textContent = MODELOS[atual][2];
  cv.setAttribute('aria-label', `${nome} em 360°. Arraste para girar.`);
  [...$('miniaturas').children].forEach((b, i) => b.setAttribute('aria-selected', i === atual));
  const fila = $('miniaturas'), b = fila.children[atual];
  if (b && b.scrollIntoView && fila.scrollWidth > fila.clientWidth + 2) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduzir ? 'auto' : 'smooth' });
}
let trocaT;
function ir(i, direto) {
  i = mod(i); if (i === atual && !direto) return;
  const de = atual; atual = i;
  carregar(atual, 4);
  texto();
  aviso('');
  if (reduzir || direto) { ang = 2; posicionar(); pedirDesenho(); iniciarFila(); return; }
  cv.classList.add('troca');
  // o tênis grande vira imagem por um instante e desliza para a nova posição
  minis[de].style.setProperty('--o', 1);
  posicionar();
  clearTimeout(trocaT);
  trocaT = setTimeout(async () => {
    const alvo = atual, [im] = carregar(atual, 4);
    await pronto([im]);
    // decodifica fora da linha principal antes de desenhar: evita o tranco na troca
    if (im.decode) await im.decode().catch(() => { });
    if (alvo !== atual) return;
    ang = 2; desenhar();
    cv.classList.remove('troca');
    minis[atual].style.setProperty('--o', 0);
    iniciarFila(300);
  }, 520);
}
function abrirExplorar(sim) {
  explorar = sim; body.classList.toggle('explorar', sim);
  $('painel').hidden = !sim; $('voltar').hidden = !sim; document.querySelector('nav').hidden = sim;
  $('dicaTxt').textContent = sim ? 'Arraste para girar em 360°' : 'Arraste para girar';
  medir();
  if (sim) { carregar(atual, 1); setTimeout(() => $('tamanhos').querySelector('button')?.focus({ preventScroll: true }), 50); }
}
function aviso(t) { $('aviso').textContent = t; }

// ---------- giro: arrastar e girar sozinho ----------
cv.addEventListener('pointerdown', e => {
  arrastando = { x: e.clientX, y: e.clientY, a: ang, t: performance.now(), id: e.pointerId, mexeu: false };
  vel = 0;
});
addEventListener('pointermove', e => {
  if (!arrastando || e.pointerId !== arrastando.id) return;
  const dx = e.clientX - arrastando.x, dy = e.clientY - arrastando.y;
  if (!arrastando.mexeu) {
    if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
    if (!explorar && Math.abs(dy) > Math.abs(dx)) { arrastando = null; return; }
    arrastando.mexeu = true; try { cv.setPointerCapture(e.pointerId); } catch (_) { }
  }
  const porQuadro = lay.cw / 30;
  const novo = arrastando.a - dx / porQuadro;
  const agora = performance.now();
  vel = (novo - ang) / Math.max(16, agora - arrastando.t) * 16; arrastando.t = agora;
  ang = novo; parado = agora; pedirDesenho();
});
const soltar = e => { if (arrastando && arrastando.mexeu) parado = performance.now(); arrastando = null; };
addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
cv.addEventListener('click', () => { if (!explorar && !(performance.now() - parado < 300)) abrirExplorar(true); });

function laco(t) {
  const dt = Math.min(64, t - ultimo); ultimo = t;
  if (!arrastando) {
    if (Math.abs(vel) > .02 && !reduzir) { ang += vel; vel *= .92; pedirDesenho(); }
    else if (!reduzir && !document.hidden && t - parado > 2200) { ang += dt * (explorar ? .006 : .009); pedirDesenho(); }
  }
  requestAnimationFrame(laco);
}

// ---------- tamanhos e sacola ----------
for (let n = 35; n <= 42; n++) {
  const b = document.createElement('button');
  b.textContent = n; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false');
  b.onclick = () => { tamanho = n; [...$('tamanhos').children].forEach(x => x.setAttribute('aria-checked', x === b)); aviso(''); };
  $('tamanhos').append(b);
}
$('add').onclick = () => {
  if (!tamanho) { aviso('Escolha um tamanho primeiro.'); return; }
  sacola.push({ m: atual, t: tamanho }); qtd();
  aviso(`${MODELOS[atual][0]}, tamanho ${tamanho}, foi para a sacola.`);
};
function qtd() { $('qtd').textContent = `(${sacola.length})`; }
function mini(i) { return `img/mini/g${pad(i + 1)}.webp`; }
function janela(titulo, html) { $('jTitulo').textContent = titulo; $('jCorpo').innerHTML = html; if (!$('janela').open) $('janela').showModal(); }
function verSacola() {
  if (!sacola.length) { janela('Sua sacola', '<p>A sacola está vazia. Escolha um modelo, um tamanho e toque em <b>Adicionar à sacola</b>.</p>'); return; }
  janela('Sua sacola', sacola.map((x, k) => `<div class="item"><img src="${mini(x.m)}" alt=""><div><b>${MODELOS[x.m][0]}</b><br><small>Tamanho ${x.t} · ${brl(PRECO)}</small></div><button data-rm="${k}">Remover</button></div>`).join('') +
    `<div class="total"><span>Total</span><span>${brl(sacola.length * PRECO)}</span></div><button class="cta largo" id="fim">Finalizar pedido (demonstração)</button>`);
}
$('jCorpo').addEventListener('click', e => {
  const rm = e.target.closest('[data-rm]');
  if (rm) { sacola.splice(+rm.dataset.rm, 1); qtd(); verSacola(); return; }
  if (e.target.closest('#fim')) {
    const n = sacola.length; sacola = []; qtd();
    $('jCorpo').innerHTML = `<p class="ok">Pedido de demonstração registrado (${n} ${n > 1 ? 'pares' : 'par'}). Nenhuma cobrança foi feita.</p>`;
    return;
  }
  const esc = e.target.closest('[data-ir]');
  if (esc) { $('janela').close(); ir(+esc.dataset.ir); }
});
$('sacola').onclick = verSacola;
$('fechar').onclick = () => $('janela').close();
$('nCatalogo').onclick = () => janela('Catálogo', '<div class="grade">' + MODELOS.map((m, i) => `<button data-ir="${i}"><img src="${mini(i)}" alt="" loading="lazy"><b>${m[0]}</b><span>${brl(PRECO)}</span></button>`).join('') + '</div>');
$('nEstudio').onclick = () => janela('Estúdio', '<p>Cada tênis foi filmado em um estúdio 3D com luz física (Blender, Cycles): 48 quadros por volta completa, um a cada 7,5°. O fundo dourado também é uma cena 3D renderizada.</p><p>Ao arrastar, a página só escolhe o quadro certo. Por isso a imagem fica realista até no celular.</p><p>Nomes, modelos, preços e sacola são de demonstração. Nenhuma compra é feita.</p><p>Projeto de demonstração da GRX Intelligence. Tipografia: Bodoni Moda, Manrope e IBM Plex Mono.</p>');
$('nColecao').onclick = () => { if (explorar) abrirExplorar(false); };
$('marca').onclick = () => { pararDemo(); if (explorar) abrirExplorar(false); ir(0); };
$('voltar').onclick = () => { pararDemo(); abrirExplorar(false); };
$('explorar').onclick = () => abrirExplorar(true);
$('ant').onclick = () => { pararDemo(); ir(atual - 1); };
$('prox').onclick = () => { pararDemo(); ir(atual + 1); };
$('tela').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => { }); };
addEventListener('keydown', e => {
  if ($('janela').open) return;
  if (e.key === 'Escape' && explorar) abrirExplorar(false);
  if (e.target.closest('#tamanhos')) return;
  if (e.key === 'ArrowRight') { if (explorar) { ang += 2; pedirDesenho(); } else ir(atual + 1); }
  if (e.key === 'ArrowLeft') { if (explorar) { ang -= 2; pedirDesenho(); } else ir(atual - 1); }
});

// ---------- reduzir movimento ----------
function aplicarReduzir() { body.classList.toggle('reduzir', reduzir); $('reduzir').setAttribute('aria-pressed', reduzir); }
$('reduzir').onclick = () => { reduzir = !reduzir; localStorage.setItem('gs-reduzir', reduzir ? '1' : '0'); aplicarReduzir(); };

// ---------- demo de 15 s ----------
function pararDemo() { demoT.forEach(clearTimeout); demoT = []; body.classList.remove('demo-on'); $('demoTxt').textContent = 'Demo'; }
$('demo').onclick = () => {
  if (demoT.length) { pararDemo(); if (explorar) abrirExplorar(false); return; }
  body.classList.add('demo-on'); $('demoTxt').textContent = 'Parar';
  if (explorar) abrirExplorar(false);
  ir(0);
  [[1500, () => ir(1)], [3000, () => ir(2)], [4500, () => abrirExplorar(true)], [10500, () => abrirExplorar(false)], [12000, () => ir(3)], [13500, () => ir(4)], [15000, pararDemo]]
    .forEach(([ms, f]) => demoT.push(setTimeout(f, ms)));
};
// qualquer toque fora do botão Demo para a demonstração (no celular o painel cobre o botão)
addEventListener('pointerdown', e => { if (demoT.length && !e.target.closest('#demo')) pararDemo(); }, true);
addEventListener('keydown', e => { if (demoT.length && e.key === 'Escape') pararDemo(); }, true);

// ---------- início ----------
MODELOS.forEach((m, i) => {
  const im = new Image(); im.src = mini(i); im.alt = ''; im.decoding = 'async';
  $('orbita').append(im); minis.push(im);
  const b = document.createElement('button');
  b.setAttribute('role', 'option'); b.setAttribute('aria-label', m[0]);
  b.innerHTML = `<img src="${mini(i)}" alt="">`;
  b.onclick = () => { pararDemo(); ir(i); };
  $('miniaturas').append(b);
});
aplicarReduzir(); qtd();
medir(); texto();
addEventListener('resize', medir);
(async () => {
  const fundo = new Image(); fundo.src = `img/fundo-${movel ? 'm' : 'd'}.webp`;
  const primeiro = carregar(atual, 4), tudo = [fundo, ...primeiro, ...minis];
  let feito = 0;
  tudo.forEach(im => (im.complete && im.naturalWidth ? Promise.resolve() : new Promise(ok => { im.addEventListener('load', ok, { once: true }); im.addEventListener('error', ok, { once: true }); })).then(() => { feito++; $('cargaBarra').style.width = (feito / tudo.length * 100) + '%'; }));
  await Promise.race([pronto(tudo), new Promise(ok => setTimeout(ok, 9000))]);
  primeiro.forEach(im => { if (im.complete && im.naturalWidth) im.ok = true; });
  desenhar();
  $('carga').classList.add('fora');
  setTimeout(() => $('carga').remove(), 700);
  requestAnimationFrame(laco);
  // o resto dos quadros só no primeiro toque/tecla ou depois de 7 s parado: a abertura fica leve
  let filaIniciada = false;
  const comecar = () => { if (filaIniciada) return; filaIniciada = true; iniciarFila(); };
  ['pointerdown', 'keydown', 'wheel'].forEach(t => addEventListener(t, comecar, { once: true, passive: true }));
  setTimeout(comecar, 7000);
})();
