import { NEGOCIO, MENU, OPCIONES, fmtGs } from './menu.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const APP_VERSION = 'v2';
const TITLES = { menu: 'Menú', ajustes: 'Ajustes', acerca: 'Acerca de' };
const FLYER_URL = 'img/menu.jpg';
const FLYER_FILE = 'menu-pizza.jpg';
const POR_ID = new Map(OPCIONES.map((o) => [o.id, o]));

const state = {
  view: 'menu',
  pedido: cargarPedido(), // { idOpcion: cantidad }
};

/* ---------- Utilidades ---------- */

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
}

function icon(name, cls = '') {
  return `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
}

function plural(n, uno, varios) {
  return `${n} ${n === 1 ? uno : varios}`;
}

/* ---------- Google Analytics ---------- */

// Envía un evento a Analytics. Si la etiqueta no cargó (sin internet, bloqueador), no pasa nada.
function track(name, params = {}) {
  try {
    window.gtag?.('event', name, params);
  } catch { /* sin Analytics */ }
}

function gaItem(o, quantity) {
  return {
    item_id: o.id,
    item_name: o.nombre,
    item_category: MENU.find((p) => p.id === o.pizza)?.nombre,
    price: o.precio,
    quantity,
  };
}

function gaPedido() {
  const { lineas: ls, cantidad, total } = resumen();
  return { currency: 'PYG', value: total, cantidad, items: ls.map((l) => gaItem(l, l.cantidad)) };
}

let toastTimer;
function toast(msg, { intent = 'info', ms = 3000 } = {}) {
  const el = $('#toast');
  // Un diálogo abierto tapa todo lo demás: el aviso tiene que ir dentro de él.
  const open = $$('dialog[open]');
  const host = open[open.length - 1] || document.body;
  if (el.parentElement !== host) host.append(el);
  const icons = { info: 'info-f', success: 'check-f', warning: 'warning-f', error: 'error-f' };
  $('#toastIcon').setAttribute('href', `#i-${icons[intent] || 'info-f'}`);
  $('#toastText').textContent = msg;
  el.className = `toast ${intent}`;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

function confirmar({ titulo, mensaje, ok = 'Aceptar', cancelar = 'Cancelar' }) {
  const dlg = $('#dlgConfirmar');
  $('#confTitulo').textContent = titulo;
  $('#confMensaje').textContent = mensaje;
  $('#confSi').textContent = ok;
  $('#confNo').textContent = cancelar;
  dlg.returnValue = '';
  dlg.showModal();
  return new Promise((resolve) => {
    dlg.addEventListener('close', () => resolve(dlg.returnValue === 'si'), { once: true });
  });
}

function waLink(texto, numero = NEGOCIO.whatsapp) {
  const n = String(numero || '').replace(/\D/g, '');
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;
}

/* ---------- Pedido ---------- */

function cargarPedido() {
  try {
    const raw = JSON.parse(localStorage.getItem('pedido') || '{}');
    const out = {};
    for (const [id, n] of Object.entries(raw)) {
      // Si una pizza se sacó del menú, se descarta del pedido guardado.
      if (POR_ID.has(id) && Number.isInteger(n) && n > 0) out[id] = Math.min(n, 99);
    }
    return out;
  } catch {
    return {};
  }
}

function guardarPedido() {
  localStorage.setItem('pedido', JSON.stringify(state.pedido));
}

function lineas() {
  return OPCIONES
    .filter((o) => state.pedido[o.id])
    .map((o) => ({ ...o, cantidad: state.pedido[o.id], subtotal: o.precio * state.pedido[o.id] }));
}

function resumen() {
  const ls = lineas();
  return {
    lineas: ls,
    cantidad: ls.reduce((s, l) => s + l.cantidad, 0),
    total: ls.reduce((s, l) => s + l.subtotal, 0),
  };
}

function cambiarCantidad(id, delta) {
  const antes = state.pedido[id] || 0;
  const n = Math.max(0, Math.min(99, antes + delta));
  if (n === antes) return;
  const o = POR_ID.get(id);
  track(n > antes ? 'add_to_cart' : 'remove_from_cart', {
    currency: 'PYG', value: o.precio, items: [gaItem(o, 1)],
  });
  if (n) state.pedido[id] = n;
  else delete state.pedido[id];
  guardarPedido();
  renderPedidoEnMenu(id);
  if ($('#dlgPedido').open) {
    if (resumen().cantidad) renderPedido();
    else $('#dlgPedido').close();
  }
}

async function vaciarPedido() {
  if (!resumen().cantidad) return;
  const ok = await confirmar({
    titulo: '¿Vaciar el pedido?',
    mensaje: 'Se quitan todas las pizzas que elegiste.',
    ok: 'Vaciar',
  });
  if (!ok) return;
  track('vaciar_pedido', gaPedido());
  state.pedido = {};
  guardarPedido();
  if ($('#dlgPedido').open) $('#dlgPedido').close();
  renderMenu();
  toast('Pedido vacío.', { intent: 'success' });
}

function datosEntrega() {
  try {
    return JSON.parse(localStorage.getItem('pedidoDatos') || '{}');
  } catch {
    return {};
  }
}

function leerDatosEntrega() {
  return {
    nombre: $('#pedidoNombre').value.trim(),
    entrega: $('input[name="entrega"]:checked')?.value || 'retiro',
    direccion: $('#pedidoDireccion').value.trim(),
    nota: $('#pedidoNota').value.trim(),
  };
}

function textoPedido() {
  const { lineas: ls, total } = resumen();
  const d = leerDatosEntrega();
  const out = ['Hola! Quiero hacer un pedido 🍕', ''];
  for (const l of ls) out.push(`• ${l.cantidad} × ${l.nombre} — ${fmtGs(l.subtotal)}`);
  out.push('', `*Total: ${fmtGs(total)}*`, '');
  if (d.nombre) out.push(`Nombre: ${d.nombre}`);
  out.push(`Entrega: ${d.entrega === 'delivery' ? 'Delivery' : 'Paso a retirar'}`);
  if (d.entrega === 'delivery' && d.direccion) out.push(`Dirección: ${d.direccion}`);
  if (d.nota) out.push(`Comentario: ${d.nota}`);
  return out.join('\n');
}

function abrirPedido() {
  if (!resumen().cantidad) return;
  const d = datosEntrega();
  $('#pedidoNombre').value = d.nombre || '';
  $('#pedidoDireccion').value = d.direccion || '';
  $('#pedidoNota').value = '';
  const entrega = d.entrega === 'delivery' ? 'delivery' : 'retiro';
  $(`input[name="entrega"][value="${entrega}"]`).checked = true;
  $('#campoDireccion').hidden = entrega !== 'delivery';
  renderPedido();
  $('#dlgPedido').showModal();
  track('view_cart', gaPedido());
}

function enviarPedido() {
  if (!resumen().cantidad) return;
  const d = leerDatosEntrega();
  if (d.entrega === 'delivery' && !d.direccion) {
    toast('Escribe la dirección para el delivery.', { intent: 'warning' });
    $('#pedidoDireccion').focus();
    return;
  }
  // Se recuerdan el nombre y la dirección para el próximo pedido (el comentario no).
  localStorage.setItem('pedidoDatos', JSON.stringify({ nombre: d.nombre, entrega: d.entrega, direccion: d.direccion }));
  // El pedido enviado es la conversión principal: marcar "generate_lead" como evento clave en Analytics.
  // No se envían el nombre, la dirección ni el comentario del cliente.
  track('generate_lead', { ...gaPedido(), metodo: 'whatsapp', entrega: d.entrega });
  window.open(waLink(textoPedido()), '_blank', 'noopener');
}

/* ---------- Vistas ---------- */

function switchView(view) {
  if (view === 'acerca' && !NEGOCIO.mostrarAcerca) view = 'menu';
  state.view = view;
  for (const tab of $$('.tabbar-item')) tab.setAttribute('aria-selected', String(tab.dataset.view === view));
  for (const sec of $$('main .view')) sec.hidden = sec.id !== `view-${view}`;
  $('#viewTitle').textContent = TITLES[view];
  renderFab();
  if (view === 'ajustes') renderAjustes();
}

function stepperHtml(id, cantidad, nombre) {
  if (!cantidad) {
    return `<button class="btn btn-sm btn-add" type="button" data-act="inc" data-id="${id}" aria-label="Agregar ${esc(nombre)} al pedido">${icon('add')}Agregar</button>`;
  }
  return `<div class="stepper" role="group" aria-label="Cantidad de ${esc(nombre)}">
    <button class="btn-icon btn-icon-sm" type="button" data-act="dec" data-id="${id}" aria-label="${cantidad === 1 ? 'Quitar' : 'Uno menos'}">${icon(cantidad === 1 ? 'delete' : 'subtract')}</button>
    <span class="stepper-n" aria-live="polite">${cantidad}</span>
    <button class="btn-icon btn-icon-sm" type="button" data-act="inc" data-id="${id}" aria-label="Uno más">${icon('add')}</button>
  </div>`;
}

function opcionHtml(p, o) {
  const nombre = o.nombre || p.nombre;
  const titulo = p.opciones.length > 1 ? `<p class="opcion-name">${esc(o.etiqueta || nombre)}</p>` : '';
  const [, monto] = fmtGs(o.precio).split(' ');
  return `<div class="opcion">
    ${titulo}
    <p class="opcion-desc">${esc(o.desc)}</p>
    <div class="opcion-bottom">
      <span class="price"><small>Gs.</small> ${monto}</span>
      <span data-step="${o.id}">${stepperHtml(o.id, state.pedido[o.id], nombre)}</span>
    </div>
  </div>`;
}

function renderMenu() {
  $('#listaMenu').innerHTML = MENU.map((p) => `
    <li class="card pizza">
      <span class="pizza-ic" aria-hidden="true">${p.icono}</span>
      <div class="pizza-body">
        <h2 class="pizza-name">${esc(p.nombre)}</h2>
        ${p.opciones.map((o) => opcionHtml(p, o)).join('')}
      </div>
    </li>`).join('');
  renderFab();
}

// Cambia solo los botones de una pizza, sin perder el foco del botón tocado.
function renderPedidoEnMenu(id) {
  const box = $(`[data-step="${id}"]`);
  if (box) {
    const activo = document.activeElement;
    const act = box.contains(activo) ? activo.dataset.act : null;
    box.innerHTML = stepperHtml(id, state.pedido[id], POR_ID.get(id).nombre);
    if (act) ($(`[data-act="${act}"]`, box) || $('[data-act]', box))?.focus();
  }
  renderFab();
}

function renderFab() {
  const { cantidad, total } = resumen();
  const fab = $('#fab');
  fab.hidden = state.view !== 'menu' || !cantidad;
  if (cantidad) $('#fabLabel').textContent = `Ver pedido (${cantidad}) · ${fmtGs(total)}`;
}

function renderPedido() {
  const { lineas: ls, total } = resumen();
  $('#pedidoLista').innerHTML = ls.map((l) => `
    <li class="pedido-row">
      <span class="pedido-name">${esc(l.nombre)}</span>
      <span class="pedido-sub">${fmtGs(l.subtotal)}</span>
      <span class="caption">${fmtGs(l.precio)} c/u</span>
      ${stepperHtml(l.id, l.cantidad, l.nombre)}
    </li>`).join('');
  $('#pedidoTotal').textContent = fmtGs(total);
}

function renderAjustes() {
  const { cantidad, total } = resumen();
  $('#pedidoInfo').textContent = cantidad
    ? `Tienes ${plural(cantidad, 'pizza', 'pizzas')} en el pedido, por ${fmtGs(total)}.`
    : 'Todavía no elegiste ninguna pizza.';
  $('#vaciarAjustesBtn').disabled = !cantidad;
  $('#versionInfo').textContent = `${NEGOCIO.nombre} · versión ${APP_VERSION}`;
}

function setupContacto() {
  const wa = $('#contactoWhatsapp');
  const tel = $('#contactoLlamar');
  if (NEGOCIO.whatsapp) {
    wa.href = waLink('Hola! Tengo una consulta sobre el menú de pizzas.');
    wa.hidden = false;
  }
  if (NEGOCIO.telefono) {
    tel.href = `tel:+${String(NEGOCIO.telefono).replace(/\D/g, '')}`;
    tel.hidden = false;
  }
  $('#contactoCard').hidden = !NEGOCIO.whatsapp && !NEGOCIO.telefono;
}

/* ---------- Compartir ---------- */

function appUrl() {
  return new URL('./', location.href).href;
}

function textoInvitacion() {
  const precios = OPCIONES.map((o) => `• ${o.nombre}: ${fmtGs(o.precio)}`);
  return [
    `🍕 *${NEGOCIO.nombre}*`,
    '',
    ...precios,
    '',
    'Mira el menú y haz tu pedido por WhatsApp desde la app:',
    appUrl(),
  ].join('\n');
}

function download(file) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// Devuelve cómo se compartió ('menu_celular' o 'descarga'), o null si la persona canceló.
async function shareFile(file, title, text) {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title, ...(text ? { text } : {}) });
      return 'menu_celular';
    } catch (e) {
      if (e.name === 'AbortError') return null;
    }
  }
  download(file);
  toast('Este navegador no deja compartir archivos: se descargó la imagen.', { ms: 5000 });
  return 'descarga';
}

async function flyerFile() {
  const res = await fetch(FLYER_URL);
  if (!res.ok) throw new Error('No se encontró la imagen del menú.');
  return new File([await res.blob()], FLYER_FILE, { type: 'image/jpeg' });
}

async function compartirFlyer() {
  try {
    const method = await shareFile(await flyerFile(), NEGOCIO.nombre, `${NEGOCIO.nombre}: pide por WhatsApp desde ${appUrl()}`);
    if (method) track('share', { method, content_type: 'imagen_menu' });
  } catch (e) {
    toast(e.message, { intent: 'error' });
  }
}

async function descargarFlyer() {
  try {
    download(await flyerFile());
    track('descargar_imagen_menu');
  } catch (e) {
    toast(e.message, { intent: 'error' });
  }
}

async function compartirApp() {
  const text = textoInvitacion();
  if (navigator.share) {
    try {
      await navigator.share({ title: NEGOCIO.nombre, text });
      track('share', { method: 'menu_celular', content_type: 'app' });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    track('share', { method: 'copiar_enlace', content_type: 'app' });
    toast('Texto copiado. Pégalo en WhatsApp.', { intent: 'success' });
  } catch {
    toast('No se pudo copiar el texto.', { intent: 'error' });
  }
}

const QR_QUIET = 4; // margen blanco estándar alrededor del código, en módulos

function makeQr(text) {
  const qrcode = window.qrcode;
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr;
}

function qrSvg(qr, label) {
  const n = qr.getModuleCount();
  const size = n + QR_QUIET * 2;
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) d += `M${c + QR_QUIET} ${r + QR_QUIET}h1v1h-1z`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="${esc(label)}">
    <rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

// Imagen PNG con el nombre, el QR y el enlace, lista para enviar o imprimir y pegar en el local.
function qrPng(qr, url) {
  const W = 900;
  const n = qr.getModuleCount();
  const scale = Math.floor(760 / (n + QR_QUIET * 2));
  const qrSize = scale * (n + QR_QUIET * 2);
  const x0 = Math.round((W - qrSize) / 2);
  const y0 = 150;
  const bandTop = y0 + qrSize + 150;
  const BAND = 110;
  const H = bandTop + BAND;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b3121b';
  ctx.fillRect(0, 0, W, 120);
  ctx.fillStyle = '#fff';
  ctx.font = '700 60px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`🍕 ${NEGOCIO.nombre}`, W / 2, 82, W - 40);

  ctx.fillStyle = '#000';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) ctx.fillRect(x0 + (c + QR_QUIET) * scale, y0 + (r + QR_QUIET) * scale, scale, scale);
    }
  }
  ctx.fillStyle = '#242424';
  ctx.font = '600 36px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Escanea y mira el menú con precios', W / 2, y0 + qrSize + 60, W - 40);
  ctx.fillStyle = '#616161';
  ctx.font = '28px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(url, W / 2, y0 + qrSize + 110, W - 40);

  ctx.fillStyle = '#b3121b';
  ctx.fillRect(0, bandTop, W, BAND);
  ctx.fillStyle = '#fff';
  ctx.font = '600 40px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Pide por WhatsApp', W / 2, bandTop + 70, W - 40);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

function openQr() {
  if (!window.qrcode) {
    toast('No se pudo generar el código QR.', { intent: 'error' });
    return;
  }
  const url = appUrl();
  $('#qrBox').innerHTML = qrSvg(makeQr(url), `Código QR para abrir ${url}`);
  $('#qrUrl').textContent = url;
  $('#dlgQr').showModal();
  track('mostrar_qr');
}

async function shareQrImage() {
  const url = appUrl();
  const blob = await qrPng(makeQr(url), url);
  if (!blob) {
    toast('No se pudo crear la imagen.', { intent: 'error' });
    return;
  }
  const method = await shareFile(new File([blob], 'qr-menu-pizza.png', { type: 'image/png' }), `Código QR de ${NEGOCIO.nombre}`);
  if (method) track('share', { method, content_type: 'qr' });
}

/* ---------- Instalación y actualizaciones ---------- */

// Chrome y Edge ofrecen el botón "Instalar" (beforeinstallprompt). En iPhone, o si Chrome
// todavía no lo ofrece (por ejemplo, si se abrió desde WhatsApp), se muestran los pasos.
let installPrompt = null;
let installed = false;
const IS_IOS = /iphone|ipad|ipod/i.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const IS_ANDROID = /android/i.test(navigator.userAgent);

function isStandalone() {
  return installed || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

function installGuide() {
  if (IS_IOS) {
    return {
      title: 'En iPhone o iPad:',
      steps: [
        'Abre este enlace en <strong>Safari</strong>.',
        'Toca el botón <strong>Compartir</strong> (el cuadrado con una flecha hacia arriba).',
        'Elige <strong>Agregar a inicio</strong> y toca <strong>Agregar</strong>.',
      ],
    };
  }
  if (IS_ANDROID) {
    return {
      title: 'En Android:',
      steps: [
        'Si la abriste desde WhatsApp, toca <strong>⋮</strong> (arriba a la derecha) y elige <strong>Abrir en Chrome</strong>.',
        'En Chrome, toca <strong>⋮</strong> y elige <strong>Instalar app</strong> (o <strong>Agregar a la pantalla principal</strong>).',
        'Toca <strong>Instalar</strong>. La app queda en la pantalla de inicio como <strong>Pizza</strong>.',
      ],
    };
  }
  return {
    title: 'En la computadora:',
    steps: [
      'Ábrela en <strong>Chrome</strong> o <strong>Edge</strong>.',
      'Haz clic en el ícono de <strong>instalar</strong>, a la derecha de la barra de direcciones (o busca <strong>Instalar</strong> en el menú ⋮).',
      'Confirma con <strong>Instalar</strong>.',
    ],
  };
}

function renderInstall() {
  const done = isStandalone();
  const can = Boolean(installPrompt);
  const guide = installGuide();
  const steps = guide.steps.map((s) => `<li><span>${s}</span></li>`).join('');
  $('#installTopBtn').hidden = done || !can;
  $('#installBar').hidden = done || localStorage.getItem('avisoInstalarOculto') === '1';
  $('#installBarBtn').textContent = can ? 'Instalar' : 'Cómo instalar';
  $('#installCard').hidden = done;
  $('#installBtn').hidden = !can;
  $('#installStepsTitle').textContent = can ? `O a mano, ${guide.title.toLowerCase()}` : guide.title;
  $('#installSteps').innerHTML = steps;
  $('#instalarIntro').textContent = guide.title;
  $('#instalarSteps').innerHTML = steps;
}

async function instalar() {
  if (!installPrompt) {
    $('#dlgInstalar').showModal();
    return;
  }
  const prompt = installPrompt;
  installPrompt = null; // cada aviso de Chrome se puede usar una sola vez
  prompt.prompt();
  const { outcome } = await prompt.userChoice;
  track('instalar_respuesta', { resultado: outcome === 'accepted' ? 'aceptado' : 'rechazado' });
  if (outcome === 'accepted') localStorage.setItem('avisoInstalarOculto', '1');
  renderInstall();
}

function setupInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e;
    renderInstall();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    installPrompt = null;
    track('app_instalada');
    renderInstall();
    toast('App instalada. Ya la tienes en la pantalla de inicio.', { intent: 'success', ms: 5000 });
  });
  for (const id of ['#installTopBtn', '#installBarBtn', '#installBtn']) $(id).addEventListener('click', instalar);
  $('#installBarClose').addEventListener('click', () => {
    localStorage.setItem('avisoInstalarOculto', '1');
    renderInstall();
    toast('Puedes instalarla cuando quieras desde Ajustes.', { ms: 4000 });
  });
  renderInstall();
}

async function setupServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  let reloading = false;
  let userAskedUpdate = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!userAskedUpdate || reloading) return;
    reloading = true;
    location.reload();
  });
  try {
    const reg = await navigator.serviceWorker.register('./sw.js');
    const showUpdate = () => {
      $('#updateBar').hidden = false;
      $('#updateBtn').onclick = () => {
        userAskedUpdate = true;
        reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
      };
    };
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate();
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate();
      });
    });
    // Buscar versión nueva (precios nuevos) cuando la app vuelve a primer plano.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && navigator.onLine) reg.update().catch(() => {});
    });
  } catch (e) {
    console.warn('Service worker no registrado', e);
  }
}

function setupOnlineBadge() {
  const update = () => { $('#offlineBadge').hidden = navigator.onLine; };
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  update();
}

/* ---------- Eventos ---------- */

function bindEvents() {
  for (const tab of $$('.tabbar-item')) {
    tab.addEventListener('click', () => {
      if (tab.dataset.view !== state.view) track('ver_seccion', { seccion: tab.dataset.view });
      switchView(tab.dataset.view);
    });
  }
  for (const btn of $$('[data-close]')) btn.addEventListener('click', () => btn.closest('dialog').close());
  // Tocar fuera de un diálogo chico lo cierra.
  for (const id of ['#dlgQr', '#dlgInstalar']) {
    $(id).addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
  }

  // Botones Agregar / − / + del menú y del pedido.
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    cambiarCantidad(btn.dataset.id, btn.dataset.act === 'inc' ? 1 : -1);
  });

  $('#fab').addEventListener('click', abrirPedido);
  $('#vaciarBtn').addEventListener('click', vaciarPedido);
  $('#vaciarAjustesBtn').addEventListener('click', async () => {
    await vaciarPedido();
    renderAjustes();
  });
  $('#formPedido').addEventListener('submit', (e) => {
    e.preventDefault();
    enviarPedido();
  });
  for (const r of $$('input[name="entrega"]')) {
    r.addEventListener('change', () => {
      const delivery = r.value === 'delivery' && r.checked;
      $('#campoDireccion').hidden = !delivery;
      if (delivery && !$('#pedidoDireccion').value) $('#pedidoDireccion').focus();
    });
  }

  $('#verFlyerBtn').addEventListener('click', () => {
    $('#dlgFlyer').showModal();
    track('ver_imagen_menu');
  });
  $('#shareAppWhatsapp').addEventListener('click', () => track('share', { method: 'whatsapp', content_type: 'app' }));
  $('#contactoWhatsapp').addEventListener('click', () => track('contacto_whatsapp'));
  $('#contactoLlamar').addEventListener('click', () => track('contacto_telefono'));
  $('#flyerShareBtn').addEventListener('click', compartirFlyer);
  $('#shareFlyerBtn').addEventListener('click', compartirFlyer);
  $('#downloadFlyerBtn').addEventListener('click', descargarFlyer);
  $('#shareTopBtn').addEventListener('click', compartirApp);
  $('#shareAppWhatsapp').href = waLink(textoInvitacion(), '');
  $('#shareAppOtherBtn span').textContent = navigator.share ? 'Otras apps' : 'Copiar enlace';
  $('#shareAppOtherBtn').addEventListener('click', compartirApp);
  $('#qrBtn').addEventListener('click', openQr);
  $('#qrShareBtn').addEventListener('click', shareQrImage);

  // Si se cambia el pedido en otra pestaña, se actualiza aquí también.
  window.addEventListener('storage', (e) => {
    if (e.key !== 'pedido') return;
    state.pedido = cargarPedido();
    renderMenu();
    if (state.view === 'ajustes') renderAjustes();
  });
}

function init() {
  $('.tabbar-item[data-view="acerca"]').hidden = !NEGOCIO.mostrarAcerca;
  document.title = NEGOCIO.nombre;
  renderMenu();
  setupContacto();
  bindEvents();
  setupInstall();
  setupOnlineBadge();
  setupServiceWorker();
  const inicial = location.hash.slice(1);
  switchView(TITLES[inicial] ? inicial : 'menu');
}

init();
