// Genera el carrusel de Instagram "Cómo jugar al Quidditch" (PNG verticales de 1080x1350).
// Arranca el juego en local, juega con personajes inventados en iPhones simulados, saca las capturas
// marcando en naranja el botón de cada paso y arma las imágenes con el estilo de la página.
//
// Uso:  node herramientas/carrusel.js            (deja las imágenes en la carpeta carrusel/)
//       node herramientas/carrusel.js otra/carpeta
//
// Si la página cambia, basta con volver a ejecutarlo.

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const http = require('http');
const WebSocket = require('ws');
const { chromium, devices } = require('playwright');

const RAIZ = path.join(__dirname, '..');
const SALIDA = path.resolve(process.argv[2] || path.join(RAIZ, 'carrusel'));
const DIRECCION = 'https://quidditch-amigos.onrender.com';   // la que se muestra en la portada
const PUERTO = 3123;
const LOCAL = `http://127.0.0.1:${PUERTO}/`;
const CLAVE = crypto.randomBytes(8).toString('hex');            // contraseña de un solo uso, nunca se muestra
const CODIGO = 'FIESTA';
const NARANJA = '#ff8a1f';

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- Servidor local
function arrancarServidor() {
  const srv = spawn(process.execPath, ['server.js'], {
    cwd: RAIZ, stdio: 'ignore',
    env: { ...process.env, PORT: String(PUERTO), ADMIN_PASSWORD: CLAVE, CAPITAN_PASSWORD: crypto.randomBytes(8).toString('hex'), INICIO_MS: '400' },
  });
  return srv;
}
async function esperarServidor() {
  for (let i = 0; i < 50; i++) {
    const ok = await new Promise((r) => http.get(LOCAL + 'salud', (res) => { res.resume(); r(res.statusCode === 200); }).on('error', () => r(false)));
    if (ok) return;
    await esperar(200);
  }
  throw new Error('El servidor local no arrancó');
}

// Administración por WebSocket (no sale en ninguna captura)
function admin() {
  const ws = new WebSocket(`ws://127.0.0.1:${PUERTO}`);
  const mandar = (m) => ws.send(JSON.stringify(m));
  return new Promise((ok, mal) => {
    ws.on('error', mal);
    ws.on('open', () => ok({ ws, mandar }));
  });
}

// ---------------------------------------------------------------- Personajes inventados
const AVATARES = {
  Luna: { genero: 'chica', piel: 1, pelo: 'ondulado', peloColor: 3, ojos: 2, expresion: 'sonrisa', accesorios: ['flor', 'aretes'], uniforme: 'quidditch', escoba: 'veloz', escobaColor: 'oscura', mascota: 'lechuza', mascotaColor: 'blanca' },
  Mateo: { genero: 'chico', piel: 2, pelo: 'alborotado', peloColor: 1, ojos: 0, expresion: 'sonrisa', accesorios: ['vuelo'], uniforme: 'quidditch', escoba: 'clasica', escobaColor: 'clara', mascota: 'perro', mascotaColor: 'dorado' },
  Sofia: { genero: 'chica', piel: 4, pelo: 'trenza', peloColor: 0, ojos: 1, expresion: 'seria', accesorios: ['cinta'], uniforme: 'quidditch', escoba: 'antigua', escobaColor: 'roja', mascota: 'gato', mascotaColor: 'naranja' },
  Tomas: { genero: 'chico', piel: 0, pelo: 'raya', peloColor: 4, ojos: 3, expresion: 'seria', accesorios: ['gafas'], uniforme: 'quidditch', escoba: 'veloz', escobaColor: 'negra', mascota: 'conejo', mascotaColor: 'gris' },
  Valentina: { genero: 'chica', piel: 3, pelo: 'coleta', peloColor: 2, ojos: 4, expresion: 'sonrisa', accesorios: ['lazo'], uniforme: 'quidditch', escoba: 'clasica', escobaColor: 'oscura', mascota: 'ninguna', mascotaColor: '' },
  Diego: { genero: 'chico', piel: 5, pelo: 'rizos_cerrados', peloColor: 0, ojos: 0, expresion: 'sonrisa', accesorios: ['bufanda'], uniforme: 'quidditch', escoba: 'clasica', escobaColor: 'clara', mascota: 'ninguna', mascotaColor: '' },
  Camila: { genero: 'chica', piel: 2, pelo: 'melena', peloColor: 5, ojos: 2, expresion: 'sonrisa', accesorios: ['gafas', 'aretes'], uniforme: 'escolar', escoba: 'clasica', escobaColor: 'clara', mascota: 'conejo', mascotaColor: 'blanco' },
};

let navegador;
async function nuevaPagina(avatar) {
  const ctx = await navegador.newContext({ ...devices['iPhone 13'] });
  if (avatar) await ctx.addInitScript((a) => { try { localStorage.setItem('quidditch_avatar', JSON.stringify(a)); } catch {} }, avatar);
  const p = await ctx.newPage();
  p.on('dialog', (d) => d.accept());
  p.on('pageerror', (e) => console.log('  (error en la página)', e.stack));
  await p.goto(LOCAL);
  await p.evaluate(() => document.fonts.ready);
  return p;
}
async function entrar(p, nombre, casa) {
  await p.fill('#i-nombre', nombre);
  await p.click(`#casas-entrar [data-casa-pick="${casa}"]`);
  await p.fill('#i-codigo', CODIGO);
  await p.click('#f-entrar button[type=submit]');
  await p.waitForSelector('#p-sala:not(.oculto)');
}

// ---------------------------------------------------------------- Capturas
// Recorta la zona que ocupan los elementos indicados (con un margen) y marca en naranja el botón del paso.
async function captura(p, incluir, marcar, { margen = 14, quitarBanners = true, ocultar = [], quitar = [], anchoCompleto = false } = {}) {
  await p.evaluate(({ marcar, NARANJA, quitarBanners, ocultar, quitar }) => {
    document.querySelectorAll('.oculto-carrusel, .fuera-carrusel').forEach((e) => e.classList.remove('oculto-carrusel', 'fuera-carrusel'));
    for (const sel of ocultar) document.querySelectorAll(sel).forEach((e) => e.classList.add('oculto-carrusel'));
    for (const sel of quitar) document.querySelectorAll(sel).forEach((e) => e.classList.add('fuera-carrusel'));
    document.querySelectorAll('.marca-carrusel').forEach((e) => e.classList.remove('marca-carrusel'));
    if (!document.getElementById('estilo-carrusel')) {
      const st = document.createElement('style');
      st.id = 'estilo-carrusel';
      st.textContent = `.marca-carrusel { outline: 5px solid ${NARANJA} !important; outline-offset: 4px !important; box-shadow: 0 0 0 11px rgba(255,138,31,.28) !important; }
        .snitch, .snitch .ala { animation: none !important; }
        .oculto-carrusel { visibility: hidden !important; }
        .fuera-carrusel { display: none !important; }`;
      document.head.appendChild(st);
    }
    if (quitarBanners) { document.querySelectorAll('#banners .banner').forEach((b) => b.remove()); document.getElementById('flash').classList.add('oculto'); }
    if (marcar) document.querySelector(marcar).classList.add('marca-carrusel');
  }, { marcar, NARANJA, quitarBanners, ocultar, quitar });
  const primero = await p.$(incluir[0]);
  const enCapa = await primero.evaluate((e) => !!e.closest('.capa'));
  if (!enCapa) { await primero.scrollIntoViewIfNeeded(); await esperar(150); }
  else await p.evaluate(() => window.scrollTo(0, 0));   // pantallas flotantes: con la página arriba, lo que se ve coincide con el recorte
  const caja = await p.evaluate(({ incluir, margen, anchoCompleto }) => {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const sel of incluir) {
      const r = document.querySelector(sel).getBoundingClientRect();
      x1 = Math.min(x1, r.left); y1 = Math.min(y1, r.top); x2 = Math.max(x2, r.right); y2 = Math.max(y2, r.bottom);
    }
    const ancho = document.documentElement.clientWidth;
    x1 = Math.max(0, x1 - margen); x2 = Math.min(ancho, x2 + margen);
    if (anchoCompleto) { x1 = 0; x2 = ancho; }
    // Las pantallas que flotan encima (retos, snitch) se capturan tal como se ven, sin "página completa"
    const fijo = !!document.querySelector(incluir[0]).closest('.capa');
    return { fijo, x: x1, y: Math.max(0, y1 - margen) + (fijo ? 0 : window.scrollY), width: x2 - x1, height: y2 - y1 + 2 * margen };
  }, { incluir, margen, anchoCompleto });
  const { fijo, ...clip } = caja;
  const buf = await p.screenshot({ clip, fullPage: !fijo });
  await p.evaluate(() => document.querySelectorAll('.oculto-carrusel, .marca-carrusel, .fuera-carrusel').forEach((e) => e.classList.remove('oculto-carrusel', 'marca-carrusel', 'fuera-carrusel')));
  return 'data:image/png;base64,' + buf.toString('base64');
}

// ---------------------------------------------------------------- Recorrido por el juego
async function sacarCapturas() {
  const c = {};
  const jefe = await admin();
  jefe.mandar({ t: 'crear_sala', clave: CLAVE, codigo: CODIGO, equipoA: 'Ravenclaw', equipoB: 'Hufflepuff' });
  await esperar(300);

  // 1-4: la portada
  const luna = await nuevaPagina(AVATARES.Luna);
  await luna.fill('#i-nombre', 'Luna');
  c[1] = await captura(luna, ['label[for=i-nombre]', '#i-nombre'], '#i-nombre', { margen: 14, ocultar: ['label:has(+ #casas-entrar)'] });
  await luna.click('#casas-entrar [data-casa-pick="Ravenclaw"]');
  c[2] = await captura(luna, ['label:has(+ #casas-entrar)', '#casas-entrar', '#ayuda-casa'], '#casas-entrar [data-casa-pick="Ravenclaw"]', { ocultar: ['#i-nombre', '.editor'] });
  await luna.click('#btn-editor');
  await esperar(300);
  c[3] = await captura(luna, ['#btn-editor', '.editor-vista'], '#btn-editor');
  await luna.click('#btn-editor');
  await luna.fill('#i-codigo', CODIGO);
  c[4] = await captura(luna, ['label[for=i-codigo]', '#f-entrar button[type=submit]'], '#f-entrar button[type=submit]');
  await luna.click('#f-entrar button[type=submit]');
  await luna.waitForSelector('#p-sala:not(.oculto)');

  // Administración (invitada, no sale en las capturas) y el resto de jugadores
  jefe.mandar({ t: 'entrar', nombre: 'Dumbledore', casa: 'Invitado', codigo: CODIGO });
  await esperar(200);
  jefe.mandar({ t: 'ser_invitado', tipo: 'administracion', clave: CLAVE });

  // 5: elegir posición
  await esperar(400);
  c[5] = await captura(luna, ['#equipo-A .tit', '#equipo-A [data-plaza="A-cazador3"]'], '#equipo-A [data-plaza="A-cazador1"]', { margen: 6 });
  await luna.click('#equipo-A [data-plaza="A-cazador1"]');

  const jugadores = [['Mateo', 'Ravenclaw', 'A-cazador2'], ['Sofia', 'Ravenclaw', 'A-guardian'], ['Tomas', 'Hufflepuff', 'B-cazador1'], ['Valentina', 'Hufflepuff', 'B-cazador2'], ['Diego', 'Hufflepuff', 'B-guardian']];
  const paginas = { Luna: luna };
  for (const [n, casa, plaza] of jugadores) {
    const p = await nuevaPagina(AVATARES[n]);
    await entrar(p, n === 'Sofia' ? 'Sofía' : n === 'Tomas' ? 'Tomás' : n, casa);
    await p.click(`.equipo [data-plaza="${plaza}"]`);
    paginas[n] = p;
  }

  // 6: invitada que elige papel
  const camila = await nuevaPagina(AVATARES.Camila);
  await entrar(camila, 'Camila', 'Invitado');
  await esperar(300);
  c[6] = await captura(camila, ['#panel-invitados p:has(+ .chips)', '#panel-invitados .chips'], '#panel-invitados [data-invitado="comentaristaA"]', { margen: 12, ocultar: ['#panel-invitados .aviso-fijo'] });
  await camila.click('#panel-invitados [data-invitado="comentaristaA"]');

  // 7-8: empieza el partido; quien tenga la quaffle pasa
  await esperar(300);
  jefe.mandar({ t: 'empezar', duracion: 10 });
  let portador = null;
  for (let i = 0; i < 60 && !portador; i++) {
    await esperar(250);
    for (const p of Object.values(paginas)) if (await p.$('#panel-jugada [data-pasar]:not([disabled])')) { portador = p; break; }
  }
  if (!portador) throw new Error('Nadie recibió la quaffle');
  await esperar(1500);   // que termine la animación de la moneda
  c[7] = await captura(portador, ['#panel-jugada'], '#panel-jugada [data-pasar]', { margen: 6 });
  await portador.click('#panel-jugada [data-pasar]');
  await portador.waitForSelector('#capa-reto:not(.oculto) #vis-marca');
  // Espera a que la quaffle esté llegando a la zona verde
  await portador.evaluate(() => new Promise((ok) => {
    const zona = document.querySelector('#vis-toque .zona'), marca = document.querySelector('#vis-marca');
    const paso = () => {
      const z = zona.getBoundingClientRect(), m = marca.getBoundingClientRect();
      const x = m.left + m.width / 2;
      if (x > z.left - z.width * 0.6 && x < z.left - z.width * 0.1) { window.requestAnimationFrame = () => 0; ok(); }   // se congela aquí
      else requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }));
  c[8] = await captura(portador, ['#reto-ayuda', '#vis-toque', '#btn-tap'], '#btn-tap', { quitarBanners: false });

  // 10: comentario
  await camila.fill('#i-comentario', '¡Qué gran pase de Luna!');
  c[10] = await captura(camila, ['#panel-comentar'], '#panel-comentar button[type=submit]', { margen: 6 });

  // 9: snitch (en la práctica del buscador, que es la misma pantalla)
  const prac = await nuevaPagina(AVATARES.Tomas);
  c[11] = await captura(prac, ['#f-entrar button[type=submit]', '#ir-practica'], '#ir-practica', { ocultar: ['#ir-admin'] });
  // La snitch se ve menos de un segundo: se comprueba que seguía en pantalla al capturar; si no, se vuelve a intentar.
  for (let intento = 0; intento < 8 && !c[9]; intento++) {
    const ps = intento ? await nuevaPagina(AVATARES.Tomas) : prac;
    await ps.click('#ir-practica');
    await ps.click('[data-practica="buscador"]');
    await ps.waitForSelector('#capa-snitch.senal', { timeout: 20000 });
    const img = await captura(ps, ['#sn-zona'], '#sn-zona', { margen: 10 });
    if (await ps.$('#capa-snitch.senal')) c[9] = img;
    await ps.context().close();
  }

  // 12-15: práctica libre (cazador)
  const pc = await nuevaPagina(AVATARES.Valentina);
  await pc.click('#ir-practica');
  await pc.waitForSelector('#p-practica:not(.oculto) [data-practica="cazador"]');
  c[12] = await captura(pc, ['#p-practica .panel p.suave', '#practicas [data-practica="guardian"]'], '#practicas [data-practica="cazador"]', { margen: 10, ocultar: ['#practicas [data-practica="golpeador"]', '#practicas [data-practica="buscador"]'] });
  await pc.click('[data-practica="cazador"]');
  const tocarEnLoVerde = (congelar) => pc.evaluate((congelar) => new Promise((ok) => {
    const zona = document.querySelector('#vis-toque .zona'), marca = document.querySelector('#vis-marca');
    const paso = () => {
      const z = zona.getBoundingClientRect(), m = marca.getBoundingClientRect(), x = m.left + m.width / 2;
      if (!congelar && Math.abs(x - (z.left + z.width / 2)) < z.width * 0.2) { document.querySelector('#btn-tap').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); ok(); }
      else if (congelar && x > z.left - z.width * 0.6 && x < z.left - z.width * 0.1) { window.requestAnimationFrame = () => 0; ok(); }
      else requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }), congelar);
  await pc.waitForSelector('#capa-reto:not(.oculto) #vis-marca');
  await tocarEnLoVerde(false);              // acierta: sube al nivel 2
  await esperar(2300);
  await pc.waitForFunction(() => document.querySelector('#reto-resultado').classList.contains('oculto'));
  await tocarEnLoVerde(true);               // nivel 2: congela la quaffle cerca de lo verde
  c[13] = await captura(pc, ['#reto-titulo', '#vis-toque', '#btn-tap'], '#btn-tap', { quitar: ['#reto-escena', '#reto-ayuda'] });
  c[14] = await captura(pc, ['#salir-reto'], '#salir-reto', { margen: 14, anchoCompleto: true });
  await pc.click('#salir-reto');
  await pc.waitForSelector('#practica-resultado:not(.oculto)');
  c[15] = await captura(pc, ['#practica-resultado'], null, { margen: 8 });

  jefe.ws.close();
  return c;
}

// ---------------------------------------------------------------- Armado de las imágenes
const SNITCH = `<svg class="snitch" viewBox="0 0 120 60" aria-hidden="true">
  <defs><radialGradient id="oro" cx="35%" cy="35%"><stop offset="0" stop-color="#fff6c9"/><stop offset=".5" stop-color="#f2c14e"/><stop offset="1" stop-color="#a8730f"/></radialGradient></defs>
  <path d="M46 30 C30 8, 8 10, 2 18 C12 20, 22 26, 46 32 Z" fill="#f4efe3" opacity=".9"/><path d="M46 32 C28 30, 14 34, 8 40 C20 40, 32 38, 46 34 Z" fill="#e6dfcf" opacity=".85"/>
  <path d="M74 30 C90 8, 112 10, 118 18 C108 20, 98 26, 74 32 Z" fill="#f4efe3" opacity=".9"/><path d="M74 32 C92 30, 106 34, 112 40 C100 40, 88 38, 74 34 Z" fill="#e6dfcf" opacity=".85"/>
  <circle cx="60" cy="31" r="14" fill="url(#oro)" stroke="#8a5d0a" stroke-width="1"/>
  <path d="M48 28 Q60 22 72 28 M48 34 Q60 40 72 34" stroke="#8a5d0a" stroke-width="1" fill="none" opacity=".6"/></svg>`;

const ESTILO = `
  @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@700;900&display=swap');
  * { box-sizing: border-box; margin: 0; }
  html, body { width: 1080px; height: 1350px; overflow: hidden; }
  body { position: relative; color: #f6f1ff; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    background:
      radial-gradient(3px 3px at 12% 18%, #fff9, transparent 60%), radial-gradient(2px 2px at 78% 12%, #fff8, transparent 60%),
      radial-gradient(3px 3px at 62% 34%, #fff6, transparent 60%), radial-gradient(2px 2px at 28% 62%, #fff7, transparent 60%),
      radial-gradient(3px 3px at 88% 70%, #fff6, transparent 60%), radial-gradient(2px 2px at 45% 86%, #fff5, transparent 60%),
      radial-gradient(2px 2px at 8% 92%, #fff6, transparent 60%), radial-gradient(2px 2px at 94% 40%, #fff7, transparent 60%),
      radial-gradient(ellipse 90% 50% at 50% 0%, #3b2a72 0%, transparent 70%),
      radial-gradient(ellipse 70% 40% at 100% 100%, #2a1a4a 0%, transparent 70%),
      linear-gradient(#171230, #0e0b1f); }
  .titulo { font-family: "Cinzel", Georgia, serif; font-weight: 900; line-height: 1.05;
    background: linear-gradient(180deg, #fff1b8, #f2c14e 55%, #b47b14); -webkit-background-clip: text; background-clip: text; color: transparent; }
  .panel { background: linear-gradient(180deg, rgba(255,255,255,.075), rgba(255,255,255,.035)); border: 2px solid rgba(255,255,255,.10);
    border-radius: 36px; box-shadow: 0 16px 48px rgba(0,0,0,.3); }
  .pie { position: absolute; left: 0; right: 0; bottom: 34px; text-align: center; font-size: 26px; color: #b8aed8; letter-spacing: .02em; }
  .pie b { color: #f2c14e; }
  /* portada */
  .portada { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; padding: 110px 80px 0; text-align: center; }
  .portada .snitch { width: 300px; height: 150px; }
  .portada h1 { font-size: 108px; margin-top: 18px; }
  .portada .sub { font-size: 40px; margin-top: 26px; color: #f6f1ff; line-height: 1.3; }
  .enlace { margin-top: 46px; padding: 24px 40px; border-radius: 28px; background: rgba(242,193,78,.12); border: 3px solid #f2c14e; font-size: 34px; font-weight: 800; color: #fff1b8; }
  .enlace small { display: block; font-size: 24px; font-weight: 600; color: #b8aed8; margin-bottom: 6px; }
  .antes { margin-top: 46px; padding: 34px 44px; text-align: left; width: 100%; }
  .antes h2 { font-family: "Cinzel", Georgia, serif; font-size: 36px; color: #f2c14e; margin-bottom: 18px; }
  .antes li { font-size: 31px; line-height: 1.35; margin: 0 0 14px 34px; }
  .antes li:last-child { margin-bottom: 0; }
  /* pasos */
  .cab { position: absolute; top: 56px; left: 70px; right: 70px; display: flex; align-items: center; gap: 22px; }
  .cab .snitch { width: 120px; height: 60px; flex: none; }
  .cab h2 { font-size: 60px; }
  .pasos { position: absolute; top: 170px; left: 50px; right: 50px; bottom: 100px; display: flex; flex-direction: column; gap: 26px; }
  .paso { flex: 1; display: flex; align-items: center; gap: 30px; padding: 22px 26px; min-height: 0; }
  .paso .texto { width: 390px; flex: none; display: flex; flex-direction: column; gap: 14px; }
  .num { width: 104px; height: 104px; border-radius: 50%; display: grid; place-items: center; font-family: "Cinzel", Georgia, serif; font-weight: 900; font-size: 62px;
    color: #2a1a00; background: radial-gradient(circle at 35% 30%, #fff1b8, #f2c14e 55%, #b47b14); box-shadow: 0 0 30px rgba(242,193,78,.35); }
  .frase { font-size: 35px; line-height: 1.25; font-weight: 700; }
  .foto { flex: 1; height: 100%; min-width: 0; display: flex; align-items: center; justify-content: center; }
  .foto img { max-width: 100%; max-height: 100%; border-radius: 22px; border: 2px solid rgba(255,255,255,.18); box-shadow: 0 12px 34px rgba(0,0,0,.45); }
`;

const PASOS = [
  [1, 'Abre la página y escribe tu nombre.'],
  [2, 'Toca tu casa. Si solo vienes a mirar, toca Invitado.'],
  [3, 'Toca Personaliza tu avatar y elige cómo te ves. Se guarda para la próxima vez.'],
  [4, 'Escribe el código de la sala y toca Entrar al estadio.'],
  [5, 'Si juegas, toca Ocupar en la posición que te toca.'],
  [6, 'Si eres invitado, elige Comentarista o Espectador.'],
  [7, 'Cuando tengas la pelota, toca a quién pasarla. Luego podrás lanzar.'],
  [8, 'Toca el botón cuando la pelota esté en la zona verde.'],
  [9, 'Si eres buscador, toca en cuanto veas la snitch. Cuidado con las polillas.'],
  [10, 'Si eres comentarista, escribe lo que pasa y toca Enviar comentario.'],
  [11, 'Para entrenar cuando quieras, toca Práctica libre en la portada.'],
  [12, 'Elige la posición que quieres practicar.'],
  [13, 'Toca cuando la pelota esté en lo verde. Cada acierto sube de nivel. Tienes 3 vidas.'],
  [14, 'Para salir cuando quieras, toca Terminar.'],
  [15, 'Al final verás tu nivel y tu récord. En niveles altos ganas premios para tu avatar.'],
];
const SECCIONES = ['Antes del partido', 'En la sala', 'Durante el partido', 'Comentar y practicar', 'Práctica libre'];

function htmlPortada() {
  return `<div class="portada">${SNITCH}
    <h1 class="titulo">CÓMO JUGAR<br>AL QUIDDITCH</h1>
    <p class="sub">Guía paso a paso para jugar, comentar y practicar</p>
    <div class="enlace"><small>Entra desde el celular a</small>${DIRECCION.replace('https://', '')}</div>
    <div class="panel antes"><h2>Antes de empezar</h2><ul>
      <li>Pide a la administración el código de la sala.</li>
      <li>Si la página tarda en abrir, espera un minuto.</li>
      <li>Lo que eliges no se puede cambiar. Si te equivocas, toca Salir de la sala y vuelve a entrar.</li>
    </ul></div></div>
    <div class="pie">Desliza para ver los pasos <b>→</b></div>`;
}
function htmlPasos(i, capturas) {
  const grupo = PASOS.slice(i * 3, i * 3 + 3);
  return `<div class="cab">${SNITCH}<h2 class="titulo">${SECCIONES[i]}</h2></div>
    <div class="pasos">${grupo.map(([n, frase]) => `<div class="panel paso"><div class="texto"><div class="num">${n}</div><div class="frase">${frase}</div></div>
      <div class="foto"><img src="${capturas[n]}"></div></div>`).join('')}</div>
    <div class="pie">${i + 2} / ${SECCIONES.length + 1}${i < SECCIONES.length - 1 ? ' · Desliza <b>→</b>' : ''}</div>`;
}

async function armar(capturas) {
  fs.mkdirSync(SALIDA, { recursive: true });
  const p = await navegador.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  const paginas = [htmlPortada(), ...SECCIONES.map((_, i) => htmlPasos(i, capturas))];
  const archivos = [];
  for (const [i, cuerpo] of paginas.entries()) {
    await p.setContent(`<!doctype html><html lang="es"><head><meta charset="utf-8"><style>${ESTILO}</style></head><body>${cuerpo}</body></html>`, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    const archivo = path.join(SALIDA, `carrusel-${i + 1}.png`);
    await p.screenshot({ path: archivo });
    archivos.push(archivo);
  }
  return archivos;
}

(async () => {
  const srv = arrancarServidor();
  try {
    await esperarServidor();
    navegador = await chromium.launch();
    console.log('Sacando capturas…');
    const capturas = await sacarCapturas();
    const faltan = PASOS.filter(([n]) => !capturas[n]).map(([n]) => n);
    if (faltan.length) throw new Error('Faltan capturas de los pasos ' + faltan.join(', '));
    console.log('Armando el carrusel…');
    const archivos = await armar(capturas);
    archivos.forEach((a) => console.log('  ' + a));
  } catch (e) {
    console.error('No se pudo generar el carrusel:', e.message);
    process.exitCode = 1;
  } finally {
    if (navegador) await navegador.close();
    srv.kill();
  }
})();
