'use strict';
// Genera el carrusel de Instagram "Guía de la página de clases" (4 imágenes de 1080x1350).
// Usa la página de verdad con datos inventados (asignatura de ejemplo: Pociones), saca capturas en un
// celular simulado, marca en naranja el botón de cada paso y monta las imágenes con el estilo de cuaderno.
// Necesita Playwright (solo para hacer la guía; la página en Render no lo usa).
// Uso:  node herramientas/guia-carrusel.js carpeta-de-salida
// Si algún día cambia la página, basta con volver a ejecutarlo.

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');

const SALIDA = path.resolve(process.argv[2] || 'guia-carrusel');
const CAPTURAS = path.join(SALIDA, 'capturas');
const PUERTO = 3950;
const URL = `http://127.0.0.1:${PUERTO}`;
const CLAVE = 'Ejemplo';   // contraseña de mentira, solo para este servidor de prueba
const RAIZ = path.join(__dirname, '..');
const FUENTES = path.join(RAIZ, 'public', 'fuentes');
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

const PREGUNTAS = [
  { texto: '¿Qué ingrediente calma una poción que burbujea demasiado?', opciones: ['Pluma de grifo', 'Raíz de valeriana', 'Polvo de luna'], correcta: 1 },
  { texto: '¿Cuántas veces se remueve el Filtro de paz?', opciones: ['Tres', 'Siete', 'Doce'], correcta: 1 },
  { texto: '¿De qué color queda una poción bien hecha?', opciones: ['Azul claro', 'Negra', 'Naranja'], correcta: 0 },
  { texto: '¿Qué se usa para medir los ingredientes?', opciones: ['Una balanza', 'Una escoba', 'Una lechuza'], correcta: 0 },
  { texto: '¿Qué nunca se hace con un caldero caliente?', opciones: ['Removerlo', 'Tocarlo sin guantes', 'Taparlo'], correcta: 1 },
];
const ALUMNOS = [
  ['Elara Moonwhistle', 'Ravenclaw'], ['Bartolomé Quill', 'Gryffindor'], ['Cora Thistle', 'Hufflepuff'],
  ['Dorian Vale', 'Slytherin'], ['Iris Fernsby', 'Ravenclaw'], ['Mateo Brambly', 'Gryffindor'],
  ['Lucía Pennywort', 'Hufflepuff'], ['Silas Thornwood', 'Slytherin'], ['Ada Willowmere', 'Gryffindor'],
];

async function post(ruta, datos) {
  const r = await fetch(URL + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) });
  return r.json();
}

const cssFuentes = `
  @font-face { font-family: 'Fell'; src: url(file://${FUENTES}/fell.woff2); }
  @font-face { font-family: 'FellSC'; src: url(file://${FUENTES}/fell-versalitas.woff2); }
  @font-face { font-family: 'Caveat'; src: url(file://${FUENTES}/caveat.woff2); font-weight: 400 500; }
  @font-face { font-family: 'Caveat'; src: url(file://${FUENTES}/caveat-negrita.woff2); font-weight: 600 700; }
  @font-face { font-family: 'Crimson'; src: url(file://${FUENTES}/crimson-400.woff2); font-weight: 400; }
  @font-face { font-family: 'Crimson'; src: url(file://${FUENTES}/crimson-600.woff2); font-weight: 600; }
  @font-face { font-family: 'Crimson'; src: url(file://${FUENTES}/crimson-700.woff2); font-weight: 700; }`;

// ------------------------------------------------------------------ tareas de ejemplo (fotos para el tablón)
async function hacerTareas(navegador) {
  const p = await navegador.newPage({ viewport: { width: 900, height: 900 } });
  const html = path.join(CAPTURAS, 'tareas.html');
  fs.writeFileSync(html, `<!doctype html><meta charset="utf-8"><style>${cssFuentes}</style>
    <script src="file://${path.join(RAIZ, 'public', 'dibujos.js')}"></script><body></body>`);
  await p.goto('file://' + html);
  await p.evaluate(() => Promise.all([document.fonts.load('500 40px Caveat'), document.fonts.load('700 40px Caveat')]));
  const datos = await p.evaluate(async () => {
    const T = 900;
    const nueva = (fondo) => { const c = document.createElement('canvas'); c.width = T; c.height = T; const g = c.getContext('2d'); g.fillStyle = fondo; g.fillRect(0, 0, T, T); return [c, g]; };
    const img = (nombre, tam) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i);
      i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(dibujoSVG(nombre).replace('width="64" height="64"', `width="${tam}" height="${tam}"`)); });
    const salida = [];
    // 1) Apuntes en hoja rayada
    let [c, g] = nueva('#fbfaf4');
    g.fillStyle = '#c9daf0'; for (let y = 120; y < T; y += 56) g.fillRect(0, y, T, 3);
    g.fillStyle = '#e6a0a0'; g.fillRect(110, 0, 4, T);
    g.fillStyle = '#23306b'; g.font = '700 64px Caveat'; g.fillText('Apuntes de Pociones', 140, 100);
    g.font = '500 50px Caveat';
    ['Filtro de paz:', '- 2 gotas de jarabe de eléboro', '- polvo de piedra lunar', '- remover 7 veces', '- reposar 5 minutos', '¡No hervir!'].forEach((t, i) => g.fillText(t, 140, 220 + i * 112));
    g.drawImage(await img('pociones', 220), 640, 600, 220, 220);
    salida.push(c.toDataURL('image/jpeg', 0.85));
    // 2) Dibujo
    [c, g] = nueva('#fffdf6');
    g.drawImage(await img('pociones', 560), 170, 150, 560, 560);
    g.fillStyle = '#2b2f5e'; g.font = '700 70px Caveat'; g.textAlign = 'center'; g.fillText('Mi caldero', T / 2, 110);
    g.font = '500 44px Caveat'; g.fillText('(dibujo para la clase)', T / 2, 820);
    salida.push(c.toDataURL('image/jpeg', 0.85));
    // 3) Receta en pergamino
    [c, g] = nueva('#d9c49a');
    g.fillStyle = '#f1e2bd'; g.fillRect(70, 70, T - 140, T - 140);
    g.strokeStyle = '#8a6b3a'; g.lineWidth = 6; g.strokeRect(90, 90, T - 180, T - 180);
    g.fillStyle = '#4a2f12'; g.textAlign = 'center'; g.font = '700 66px Caveat'; g.fillText('Receta: Poción de risa', T / 2, 200);
    g.textAlign = 'left'; g.font = '500 48px Caveat';
    ['1. Agua de manantial', '2. Tres plumas de jobberknoll', '3. Una pizca de azúcar', '4. Remover hacia la derecha'].forEach((t, i) => g.fillText(t, 150, 330 + i * 100));
    g.drawImage(await img('alquimia', 160), 620, 640, 160, 160);
    salida.push(c.toDataURL('image/jpeg', 0.85));
    return salida;
  });
  await p.close();
  return datos.map((d, i) => {
    const archivo = path.join(CAPTURAS, `tarea-${i + 1}.jpg`);
    fs.writeFileSync(archivo, Buffer.from(d.split(',')[1], 'base64'));
    return { dataURL: d, archivo };
  });
}

// ------------------------------------------------------------------ capturas de la página
const RESALTE = `.resaltado-guia { outline: 6px solid #ff7a00 !important; outline-offset: 5px !important;
  box-shadow: 0 0 0 16px rgba(255, 122, 0, .28) !important; border-radius: 10px; }`;

async function capturar(p, nombre, { desde, hasta, resaltar = [], arriba = 14, abajo = 14 }) {
  await p.evaluate((sels) => {
    document.querySelectorAll('.resaltado-guia').forEach((e) => e.classList.remove('resaltado-guia'));
    for (const s of sels) {
      const e = typeof s === 'string' ? document.querySelector(s) : null;
      if (e) e.classList.add('resaltado-guia');
    }
    window.scrollTo(0, 0);
  }, resaltar);
  await esperar(250);
  const a = await p.locator(desde).first().boundingBox();
  const b = await p.locator(hasta || desde).first().boundingBox();
  const y = Math.max(0, a.y - arriba);
  const alto = b.y + b.height + abajo - y;
  const archivo = path.join(CAPTURAS, nombre + '.png');
  await p.screenshot({ path: archivo, fullPage: true, clip: { x: 0, y, width: 390, height: alto } });
  return archivo;
}

async function sacarCapturas(navegador, tareas) {
  const c = {};
  const nuevoCel = async () => {
    const ctx = await navegador.newContext({ ...devices['iPhone 13'] });
    const p = await ctx.newPage();
    p.on('dialog', (d) => d.accept());
    p.on('pageerror', (e) => console.error('Error en la página:', e.message));
    await p.addInitScript((css) => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.append(s); }); }, RESALTE);
    return p;
  };

  // --- profesor: entrar
  const pr = await nuevoCel();
  await pr.goto(URL + '/?profe');
  await pr.fill('#clave', CLAVE);
  c.login = await capturar(pr, 'login', { desde: '#vProfeLogin h1', hasta: '#btnLogin', resaltar: ['#clave', '#btnLogin'] });
  await pr.click('#btnLogin');
  await pr.waitForSelector('#formPreguntas fieldset');
  // --- escribir preguntas
  await pr.evaluate((qs) => { llenarFormulario(qs); guardarBorrador(); }, PREGUNTAS);
  await pr.evaluate(() => document.getElementById('c0_1').parentElement.classList.add('marca-correcta'));
  c.preguntas = await capturar(pr, 'preguntas', { desde: '#formPreguntas fieldset', resaltar: [] , arriba: 22 });
  // repetir con la alternativa correcta resaltada
  await pr.evaluate(() => { window.scrollTo(0, 0); });
  await pr.evaluate(() => document.getElementById('c0_1').parentElement.classList.add('resaltado-guia'));
  const fs1 = await pr.locator('#formPreguntas fieldset').first().boundingBox();
  c.preguntas = path.join(CAPTURAS, 'preguntas.png');
  await pr.screenshot({ path: c.preguntas, fullPage: true, clip: { x: 0, y: fs1.y - 22, width: 390, height: fs1.height + 36 } });
  // --- abrir quiz
  await pr.click('#btnAbrir');
  await pr.waitForSelector('#panel .codigo');
  const codigo = (await pr.textContent('#panel .codigo')).trim();
  // en la captura se ve la dirección de verdad, no la del servidor de prueba
  await pr.evaluate(() => { document.querySelector('#panel .enlace-quiz').textContent = 'https://quiz-clases.onrender.com/?c=' + document.querySelector('#panel .codigo').textContent; });
  c.codigo = await capturar(pr, 'codigo', { desde: '#panel .pizarra', resaltar: ['#panel .pizarra .btn2'] });

  // --- alumno: entrar al quiz
  const al = await nuevoCel();
  await al.goto(URL + '/?c=' + codigo);
  await al.fill('#nombre', 'Elara Moonwhistle');
  await al.click('.casa:has-text("Ravenclaw")');
  c.alumno = await capturar(al, 'alumno', { desde: 'label[for=codigo]', hasta: '#btnEntrar', resaltar: ['#codigo', '#nombre', '#btnEntrar'] });
  await al.click('#btnEntrar');
  await al.waitForSelector('#vPregunta:not([hidden])');
  // los demás alumnos responden (sin pantalla)
  for (let i = 1; i < ALUMNOS.length; i++) {
    const r = await post('/api/alumno/entrar', { codigo, nombre: ALUMNOS[i][0], casa: ALUMNOS[i][1] });
    for (;;) {
      const e = await post('/api/alumno/estado', { token: r.token });
      if (e.fase !== 'pregunta') break;
      await post('/api/alumno/responder', { token: r.token, numero: e.pregunta.numero, opcion: (i + e.pregunta.numero) % 3 });
    }
  }
  for (let i = 0; i < PREGUNTAS.length; i++) {
    await al.waitForSelector('#vPregunta:not([hidden]) .opcion:not([disabled])');
    await al.locator('.opcion').nth(i % 3).click();
    await al.waitForTimeout(700);
  }
  await pr.waitForTimeout(3500);
  // --- profesor: publicar
  c.publicar = await capturar(pr, 'publicar', { desde: '#participantes tr:nth-last-child(4)', hasta: '#panel > .btn', resaltar: ['#panel > .btn'] });
  await pr.click('#panel > .btn');
  await pr.waitForSelector('img.imagen-previa', { timeout: 15000 });
  await pr.waitForTimeout(500);
  c.imagen = await capturar(pr, 'imagen', { desde: '#resultadosProfe .tarjeta:nth-child(2) h2', hasta: '#resultadosProfe .tarjeta:nth-child(2) .btn', resaltar: ['#resultadosProfe .tarjeta:nth-child(2) .btn'], abajo: 190 });

  // --- tablón: abrir
  await pr.click('#pestTablon');
  await pr.waitForSelector('#tablonMinutos');
  // se ocultan los textos de ayuda para que la captura sea más pequeña y se lea mejor
  await pr.evaluate(() => document.querySelectorAll('#zonaTablon .tarjeta p').forEach((e) => { e.style.display = 'none'; }));
  c.tablonAbrir = await capturar(pr, 'tablon-abrir', { desde: '.pestanas', hasta: '#zonaTablon .btn', resaltar: ['#pestTablon', '#tablonMinutos', '#zonaTablon .btn'] });
  await pr.click('#zonaTablon .btn');
  await pr.waitForSelector('#zonaTablon .codigo');
  const codigoT = (await pr.textContent('#zonaTablon .codigo')).trim();
  // alumnos suben tareas
  for (let i = 1; i < 3; i++) {
    const r = await post('/api/alumno/entrar', { codigo: codigoT, nombre: ALUMNOS[i][0], casa: ALUMNOS[i][1] });
    await post('/api/tablon/subir', { token: r.token, imagen: tareas[i].dataURL });
  }
  const at = await nuevoCel();
  await at.goto(URL + '/?c=' + codigoT);
  await at.fill('#nombre', 'Elara Moonwhistle');
  await at.click('.casa:has-text("Ravenclaw")');
  await at.click('#btnEntrar');
  await at.waitForSelector('#vTablon:not([hidden])');
  await at.waitForTimeout(400);
  c.tablonSubir = await capturar(at, 'tablon-subir', { desde: '#tMia h3', hasta: '#tMia .btn', resaltar: ['#tMia .btn'], abajo: 18 });
  await at.setInputFiles('#tArchivo', tareas[0].archivo);
  await at.waitForSelector('#tMia canvas');
  await at.click('text=Clavar en el tablón');
  await at.waitForSelector('#tMia img.mia-foto');
  await pr.waitForTimeout(3500);
  await pr.evaluate(() => document.querySelectorAll('#tpCorcho img').forEach((i) => { i.loading = 'eager'; }));
  await pr.waitForTimeout(800);
  c.tablonVer = await capturar(pr, 'tablon-ver', { desde: '#tpCorcho figure', resaltar: ['#tpCorcho figure .quitar-tarea'], arriba: 30, abajo: 18 });
  return c;
}

// ------------------------------------------------------------------ montar las imágenes del carrusel
const ESTILO = `${cssFuentes}
  * { box-sizing: border-box; margin: 0; }
  body { width: 1080px; height: 1350px; overflow: hidden; color: #2b2f5e; font-family: Crimson, Georgia, serif;
    background-color: #fdfaf1;
    background-image:
      radial-gradient(circle at 40px 170px, #e6dbc1 0 15px, rgba(0,0,0,.1) 15.5px, transparent 17px),
      linear-gradient(90deg, transparent 84px, #e7a3a3 84px, #e7a3a3 88px, transparent 88px),
      repeating-linear-gradient(180deg, transparent 0 52px, #cddcf0 52px 54px);
    background-size: 100% 380px, 100% 100%, 100% 54px; }
  .hoja { position: absolute; inset: 0 40px 0 120px; display: flex; flex-direction: column; }
  .membrete { font-family: FellSC, Fell, serif; font-size: 30px; color: #5d6084; margin-top: 44px; }
  h1 { font-family: Fell, serif; font-weight: 400; font-size: 66px; line-height: 1.05; margin-top: 6px; }
  h1 small { font-family: Caveat, cursive; font-size: 44px; color: #7a1f2b; margin-left: 12px; }
  .pasos { flex: 1; display: flex; flex-direction: column; justify-content: space-evenly; padding: 10px 0 30px; }
  .paso { display: flex; align-items: center; gap: 34px; }
  .foto { flex: none; width: 470px; height: 330px; display: flex; align-items: center; justify-content: center; }
  .foto img { max-width: 100%; max-height: 100%; border-radius: 14px; border: 6px solid #fff;
    box-shadow: 0 8px 22px rgba(60,40,10,.25), 0 0 0 1px #d8cca9; background: #fff; }
  .texto { flex: 1; }
  .num { display: inline-flex; align-items: center; justify-content: center; width: 66px; height: 66px; border-radius: 50%;
    background: #7a1f2b; color: #fbefd5; font-family: Crimson, serif; font-weight: 700; font-size: 38px; margin-bottom: 12px;
    box-shadow: 0 3px 0 #5a141e; }
  .texto p { font-size: 37px; line-height: 1.22; }
  .texto b { font-weight: 700; }
  .boton { display: inline; background: #7a1f2b; color: #fbefd5; padding: 0 10px; border-radius: 8px; font-weight: 600; white-space: nowrap; }
  .nota { font-family: Caveat, cursive; font-size: 34px; color: #5d6084; line-height: 1.1; margin-top: 8px; }
  .pie { position: absolute; bottom: 26px; right: 40px; font-family: Caveat, cursive; font-size: 30px; color: #8a8aa0; }`;

function pagina(contenido, numero) {
  return `<!doctype html><html lang="es"><meta charset="utf-8"><style>${ESTILO}</style>
    <body><div class="hoja">${contenido}</div><div class="pie">${numero} / 4 · quiz-clases.onrender.com</div></body></html>`;
}
const img = (archivo) => `<img src="file://${archivo}">`;
const paso = (n, archivo, html) => `<div class="paso"><div class="foto">${img(archivo)}</div>
  <div class="texto"><div class="num">${n}</div>${html}</div></div>`;

function portada(dibujos) {
  const cursos = ['dclao', 'duelo', 'pociones', 'transformaciones', 'vuelo', 'muggles', 'astronomia', 'historia', 'encantamientos', 'adivinacion', 'alquimia', 'aparicion', 'criaturas', 'herbologia'];
  const casas = ['Gryffindor', 'Hufflepuff', 'Ravenclaw', 'Slytherin'];
  const icono = (n, t) => `<span style="display:inline-block;width:${t}px;height:${t}px;margin:6px">${dibujos[n].replace('width="64" height="64"', `width="${t}" height="${t}"`)}</span>`;
  return `<!doctype html><html lang="es"><meta charset="utf-8"><style>${ESTILO}
    .centro { text-align: center; }
    .titulo { font-family: Fell, serif; font-size: 104px; line-height: 1; margin-top: 30px; }
    .sub { font-family: Caveat, cursive; font-size: 54px; color: #7a1f2b; margin-top: 14px; }
    .iconos { margin: 34px auto 10px; width: 860px; }
    .pizarra { margin: 26px auto 0; width: 820px; background: #2f4a3c; color: #f3f1e8; border: 12px solid #7b5530; border-radius: 8px;
      padding: 22px; text-align: center; box-shadow: inset 0 0 40px rgba(0,0,0,.35), 0 6px 14px rgba(0,0,0,.2); }
    .pizarra .peq { font-family: Caveat, cursive; font-size: 38px; opacity: .9; }
    .pizarra .web { font-family: Caveat, cursive; font-weight: 700; font-size: 62px; line-height: 1.1; }
    .papel { position: relative; margin: 44px auto 0; width: 820px; background: #fffdf7; border: 1px solid #dfd3b6; padding: 30px 36px 26px;
      box-shadow: 0 8px 18px rgba(80,60,20,.15); transform: rotate(-0.6deg); }
    .papel::before { content: ''; position: absolute; top: -14px; left: 50%; width: 150px; height: 30px; margin-left: -75px;
      background: rgba(214,196,150,.65); transform: rotate(-2deg); }
    .papel h3 { font-family: FellSC, Fell, serif; font-weight: 400; font-size: 40px; margin-bottom: 10px; }
    .papel li { font-size: 35px; line-height: 1.3; margin-left: 30px; }
    </style><body><div class="hoja" style="inset: 0 40px 0 110px">
      <div class="membrete centro">Cuaderno de Hogwarts · Guía para profesores</div>
      <div class="titulo centro">Guía de la página<br>de clases</div>
      <div class="sub centro">Quiz y tablón de tareas, paso a paso</div>
      <div class="iconos centro">${cursos.map((n) => icono(n, 84)).join('')}<br>${casas.map((n) => icono(n, 84)).join('')}</div>
      <div class="pizarra"><div class="peq">Entrada para profesores</div><div class="web">quiz-clases.onrender.com/?profe</div></div>
      <div class="papel"><h3>Antes de empezar</h3><ul>
        <li>Para obtener tu contraseña, escribe al desarrollador por privado. No la compartas.</li>
        <li>Abre la página 1 o 2 minutos antes de la clase: a veces tarda un poco en cargar.</li>
      </ul></div>
    </div><div class="pie">1 / 4 · desliza →</div></body></html>`;
}

async function montar(navegador, c) {
  const p = await navegador.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  await p.goto('about:blank');
  await p.addScriptTag({ path: path.join(RAIZ, 'public', 'dibujos.js') });
  const nombres = ['dclao', 'duelo', 'pociones', 'transformaciones', 'vuelo', 'muggles', 'astronomia', 'historia', 'encantamientos', 'adivinacion', 'alquimia', 'aparicion', 'criaturas', 'herbologia', 'Gryffindor', 'Hufflepuff', 'Ravenclaw', 'Slytherin'];
  const dibujos = await p.evaluate((ns) => Object.fromEntries(ns.map((n) => [n, dibujoSVG(n)])), nombres);
  const diapositivas = [
    portada(dibujos),
    pagina(`<div class="membrete">Guía para profesores</div><h1>Cómo hacer un quiz <small>(1 de 2)</small></h1>
      <div class="pasos">
        ${paso(1, c.login, '<p>Entra en la página de profesores y escribe <b>tu contraseña</b>.</p>')}
        ${paso(2, c.preguntas, '<p>Escribe de <b>5 a 10 preguntas</b>. Toca el <b>círculo</b> de la respuesta correcta.</p>')}
        ${paso(3, c.codigo, '<p>Toca <span class="boton">Abrir quiz</span> y pasa el <b>código</b> a tus alumnos.</p>')}
      </div>`, 2),
    pagina(`<div class="membrete">Guía para profesores</div><h1>Cómo hacer un quiz <small>(2 de 2)</small></h1>
      <div class="pasos">
        ${paso(4, c.alumno, '<p>Tus alumnos entran con el <b>código</b>, su <b>nombre y apellido</b> y su <b>casa</b>.</p>')}
        ${paso(5, c.publicar, '<p>Cuando terminen, toca <span class="boton">Cerrar y publicar</span>.</p><div class="nota">Verás quién entró y cuánto lleva.</div>')}
        ${paso(6, c.imagen, '<p><b>Descarga la imagen</b> con los resultados.</p><div class="nota">Hazlo antes de 30 minutos: después se borra.</div>')}
      </div>`, 3),
    pagina(`<div class="membrete">Guía para profesores</div><h1>Tablón de tareas</h1>
      <div class="pasos">
        ${paso(1, c.tablonAbrir, '<p>Toca la pestaña <b>Tablón de tareas</b>, elige <b>10, 15 o 20 minutos</b> y ábrelo.</p>')}
        ${paso(2, c.tablonSubir, '<p>Pasa el código. Tus alumnos entran y suben una <b>foto de su tarea</b>.</p>')}
        ${paso(3, c.tablonVer, '<p>Todos ven las fotos. Puedes <b>quitar</b> una si no corresponde.</p><div class="nota">Al acabar el tiempo, se borra todo solo.</div>')}
      </div>`, 4),
  ];
  const archivos = [];
  for (let i = 0; i < diapositivas.length; i++) {
    const html = path.join(CAPTURAS, `diapositiva-${i + 1}.html`);
    fs.writeFileSync(html, diapositivas[i]);
    await p.goto('file://' + html);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    const salida = path.join(SALIDA, `guia-${i + 1}.png`);
    await p.screenshot({ path: salida });
    archivos.push(salida);
  }
  await p.close();
  return archivos;
}

(async () => {
  fs.mkdirSync(CAPTURAS, { recursive: true });
  const servidor = spawn(process.execPath, [path.join(RAIZ, 'server.js')], {
    env: { ...process.env, PORT: String(PUERTO), RENDER: '', CLAVES_CURSOS: `3=${CLAVE}` },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  let listo = '';
  servidor.stdout.on('data', (d) => { listo += d; });
  for (let i = 0; i < 50 && !listo.includes('listo'); i++) await esperar(100);
  const navegador = await chromium.launch();
  try {
    const tareas = await hacerTareas(navegador);
    const capturas = await sacarCapturas(navegador, tareas);
    const archivos = await montar(navegador, capturas);
    console.log('Carrusel listo:\n' + archivos.join('\n'));
  } finally {
    await navegador.close();
    servidor.kill();
  }
})().catch((e) => { console.error(e); process.exit(1); });
