const SUBS_PATH = '/feed/subscriptions';

const SUBS_TITLES_TO_REMOVE = ['most relevant', 'i più rilevanti', 'più rilevanti'];

const SIDEBAR_SECTION_TITLES_TO_REMOVE = [
  'explore', 'esplora',
  'more from youtube', 'altri prodotti youtube', 'altri prodotti di youtube'
];

const PLAYLISTS_ICON_SVG = `<span class="yt-icon-shape style-scope yt-icon ytSpecIconShapeHost"><div style="width: 100%; height: 100%; display: block; fill: currentcolor;"><svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" focusable="false" aria-hidden="true" style="pointer-events: none; display: inherit; width: 100%; height: 100%;"><path d="M16 15.395a.5.5 0 01.762-.426L22.5 18.5l-5.738 3.531a.5.5 0 01-.762-.425v-6.212ZM14 19H4a1 1 0 110-2h10v2Zm6-8a1 1 0 110 2H4a1 1 0 110-2h16Zm0-6a1 1 0 110 2H4a1 1 0 010-2h16Z"></path></svg></div></span>`;

// Pagina "Guarda più tardi": testo della voce del menu ⋮ da eseguire e icona del cestino (la stessa di YouTube)
const WL_REMOVE_TEXTS = ['remove from watch later', 'rimuovi da guarda più tardi'];
const TRASH_ICON_PATH = 'M19 3h-4V2a1 1 0 00-1-1h-4a1 1 0 00-1 1v1H5a2 2 0 00-2 2h18a2 2 0 00-2-2ZM6 19V7H4v12a4 4 0 004 4h8a4 4 0 004-4V7h-2v12a2 2 0 01-2 2H8a2 2 0 01-2-2Zm4-11a1 1 0 00-1 1v8a1 1 0 102 0V9a1 1 0 00-1-1Zm4 0a1 1 0 00-1 1v8a1 1 0 002 0V9a1 1 0 00-1-1Z';
const SVG_NS = 'http://www.w3.org/2000/svg';
const WL_MENU_TIMEOUT_MS = 2000;
let wlRemoveBusy = false;

function cleanSubscriptionsPage() {
  if (!location.pathname.startsWith(SUBS_PATH)) return;
  document.querySelectorAll('ytd-rich-section-renderer').forEach(s => {
    const shelf = s.querySelector('ytd-rich-shelf-renderer');
    if (!shelf) return;
    if (shelf.hasAttribute('is-shorts')) { s.remove(); return; }
    const titleEl = shelf.querySelector('#title-container span#title');
    if (!titleEl) return;
    const txt = titleEl.textContent.trim().toLowerCase();
    if (SUBS_TITLES_TO_REMOVE.some(t => txt === t)) s.remove();
  });
}

// Rimuove una section o un gruppo della sidebar, ma mai quello che contiene Home: con il menu a sezione unica
// (notato a dicembre 2026) togliere la section vorrebbe dire togliere l'intero menu
function removeUnlessContainsHome(el) {
  if (el && !el.querySelector('a#endpoint[href="/"]')) el.remove();
}

function cleanSidebar() {
  document.querySelectorAll('ytd-guide-section-renderer').forEach(s => {
    const titleEl = s.querySelector('h3 > yt-formatted-string#guide-section-title');
    if (!titleEl) return;
    const txt = titleEl.textContent.trim().toLowerCase();
    if (SIDEBAR_SECTION_TITLES_TO_REMOVE.includes(txt)) removeUnlessContainsHome(s);
  });
}

function fixSubsEntryAppearance(subsEntry) {
  // Toglie gli attributi che gli danno lo stile da "header collassabile" (is-header/is-primary nel vecchio
  // menu, has-trailing-button/no-hover-background in quello a sezione unica)
  subsEntry.removeAttribute('is-header');
  subsEntry.removeAttribute('is-primary');
  subsEntry.removeAttribute('has-trailing-button');
  subsEntry.removeAttribute('no-hover-background');
  subsEntry.removeAttribute('active');

  // Nasconde la freccia chevron a destra
  const arrow = subsEntry.querySelector('yt-icon.arrow-icon');
  if (arrow) arrow.setAttribute('hidden', '');

  // Sostituisce l'intero contenuto dell'icona (più robusto del solo <path>)
  const iconHost = subsEntry.querySelector('yt-icon.guide-icon');
  if (iconHost) iconHost.innerHTML = PLAYLISTS_ICON_SVG;
}

function reorganizeSidebar() {
  const homeEntry = document.querySelector(
    'ytd-guide-entry-renderer:has(> a#endpoint[href="/"])'
  );
  if (!homeEntry) return;
  const homeContainer = homeEntry.parentElement;
  if (!homeContainer) return;

  const subsEntry = document.querySelector(
    'ytd-guide-entry-renderer:has(> a#endpoint[href="/feed/subscriptions"])'
  );
  const watchLaterEntry = document.querySelector(
    'ytd-guide-entry-renderer:has(> a#endpoint[href="/playlist?list=WL"])'
  );
  const historyEntry = document.querySelector(
    'ytd-guide-entry-renderer:has(> a#endpoint[href="/feed/history"])'
  );
  if (!subsEntry || !watchLaterEntry || !historyEntry) return;

  // Idempotenza: se Iscrizioni è già accanto a Home lo spostamento è fatto
  if (subsEntry.parentElement !== homeContainer) {
    // Salvo le section originali PRIMA di spostare gli entry
    const originalSections = [subsEntry, watchLaterEntry].map(e => e.closest('ytd-guide-section-renderer'));

    fixSubsEntryAppearance(subsEntry);

    // Sposto i nodi (preserva tutti i listener Polymer di YouTube)
    homeEntry.after(subsEntry, watchLaterEntry, historyEntry);

    // Vecchio menu a più sezioni: rimuovo le section residue ora svuotate. Con il menu a sezione unica sono la
    // section di Home e restano
    originalSections.forEach(removeUnlessContainsHome);
  }

  // Gruppi richiudibili rimasti (menu a sezione unica: Tu, Iscrizioni, Altro): le voci utili sono già state
  // spostate. Lo faccio a ogni giro perché YouTube può ridisegnarli
  document.querySelectorAll('ytd-guide-renderer ytd-guide-collapsible-section-entry-renderer')
    .forEach(removeUnlessContainsHome);

  // Rimuovo Report history (e la sua section, se non è quella di Home)
  const reportHistoryEntry = document.querySelector(
    'ytd-guide-entry-renderer:has(> a#endpoint[href="/reporthistory"])'
  );
  if (reportHistoryEntry) {
    const reportSection = reportHistoryEntry.closest('ytd-guide-section-renderer');
    if (reportSection && !reportSection.contains(homeEntry)) reportSection.remove();
    else reportHistoryEntry.remove();
  }
}

// --- Pagina "Guarda più tardi": cestino al posto del numero progressivo di ogni video ---
// Il pulsante non chiama le API di YouTube: simula i due clic dell'utente, cioè apre il menu ⋮ della riga
// (reso invisibile via CSS) e clicca "Rimuovi da Guarda più tardi".

function isWatchLaterPage() {
  return location.pathname === '/playlist' && new URLSearchParams(location.search).get('list') === 'WL';
}

function createWatchLaterRemoveButton() {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'ytdfy-wl-remove';
  btn.setAttribute('aria-label', 'Rimuovi da Guarda più tardi');

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '24');
  svg.setAttribute('height', '24');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', TRASH_ICON_PATH);
  svg.append(path);
  btn.append(svg);

  // Il contenitore del numero è anche la maniglia per trascinare la riga: il pulsante non deve avviare il
  // trascinamento
  for (const type of ['pointerdown', 'mousedown', 'touchstart']) {
    btn.addEventListener(type, e => e.stopPropagation());
  }
  btn.addEventListener('click', e => {
    e.preventDefault();
    e.stopPropagation();
    // La riga si cerca al momento del clic: YouTube può riusare gli elementi per altri video
    const row = btn.closest('ytd-playlist-video-renderer');
    if (row) removeFromWatchLater(row);
  });
  return btn;
}

function updateWatchLaterRemoveButtons() {
  if (!isWatchLaterPage()) {
    // Altre pagine (es. un'altra playlist che riusa gli stessi elementi): via i pulsanti
    document.querySelectorAll('.ytdfy-wl-remove').forEach(btn => {
      btn.parentElement?.classList.remove('ytdfy-wl-remove-host');
      btn.remove();
    });
    return;
  }
  document.querySelectorAll('ytd-playlist-video-renderer #index-container').forEach(container => {
    container.classList.add('ytdfy-wl-remove-host');
    if (!container.querySelector(':scope > .ytdfy-wl-remove')) container.append(createWatchLaterRemoveButton());
  });
}

// Richiama check() a ogni frame finché restituisce qualcosa, al massimo per timeoutMs; altrimenti null
function waitFor(check, timeoutMs) {
  return new Promise(resolve => {
    const start = performance.now();
    const tick = () => {
      const result = check();
      if (result) resolve(result);
      else if (performance.now() - start > timeoutMs) resolve(null);
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function openMenuDropdown() {
  return [...document.querySelectorAll('ytd-popup-container tp-yt-iron-dropdown')].find(d =>
    d.style.display !== 'none' && d.getAttribute('aria-hidden') !== 'true' &&
    d.querySelector('ytd-menu-popup-renderer'));
}

function findWatchLaterRemoveItem(dropdown) {
  for (const item of dropdown.querySelectorAll('ytd-menu-service-item-renderer')) {
    const txt = item.textContent.replace(/\s+/g, ' ').trim().toLowerCase();
    const byText = WL_REMOVE_TEXTS.some(t => txt.includes(t));
    const byIcon = !!item.querySelector('path[d^="M19 3h-4V2"]');
    if (byText || byIcon) return item.querySelector('tp-yt-paper-item') || item;
  }
  return null;
}

async function removeFromWatchLater(row) {
  if (wlRemoveBusy) return;
  const menuButton = row.querySelector('#menu yt-icon-button#button button') || row.querySelector('#menu button');
  if (!menuButton) return;

  wlRemoveBusy = true;
  const root = document.documentElement;
  root.classList.add('ytdfy-wl-removing');
  let clicked = false;
  try {
    menuButton.click();
    // Il popup del menu è unico e riusato per tutte le righe: aspetto che sia aperto per QUESTA riga
    // (attributo menu-opened) e lascio un frame per il contenuto, così non clicco le voci di un video precedente
    const dropdown = await waitFor(() => row.hasAttribute('menu-opened') && openMenuDropdown(), WL_MENU_TIMEOUT_MS);
    if (dropdown) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      const item = row.hasAttribute('menu-opened') ? findWatchLaterRemoveItem(dropdown) : null;
      if (item) {
        item.click();
        clicked = true;
      }
    }
  } finally {
    if (clicked) {
      // Lascio al popup il tempo di chiudersi prima di renderlo di nuovo visibile
      setTimeout(() => {
        root.classList.remove('ytdfy-wl-removing');
        wlRemoveBusy = false;
      }, 400);
    } else {
      // Voce non trovata: il menu, se si è aperto, torna visibile e l'utente sceglie a mano
      root.classList.remove('ytdfy-wl-removing');
      wlRemoveBusy = false;
    }
  }
}

function clean() {
  cleanSubscriptionsPage();
  cleanSidebar();
  reorganizeSidebar();
  updateWatchLaterRemoveButtons();
}

const observer = new MutationObserver(() => clean());
observer.observe(document.documentElement, { childList: true, subtree: true });

document.addEventListener('yt-navigate-finish', clean);
window.addEventListener('load', clean);
clean();

// Chiede al service worker di applicare lo zoom a questa scheda (vedi background.js)
function requestZoom() {
  try {
    chrome.runtime.sendMessage({ type: 'yt-zoom' }).catch(() => {});
  } catch (e) {
    // Estensione ricaricata con la scheda aperta: contesto non più valido
  }
}

requestZoom();
document.addEventListener('yt-navigate-finish', requestZoom);
// Ritorno con Indietro da un altro sito: la pagina esce dalla cache e lo script non riparte
window.addEventListener('pageshow', e => { if (e.persisted) requestZoom(); });

// Video aperti da "Guarda più tardi" (list=WL): tolgo list e index dall'indirizzo, così YouTube non carica la
// playlist e a fine video non passa da solo al successivo. Gli altri parametri (v, t, ...) restano.
function watchLaterFreeUrl(href) {
  const url = new URL(href, location.href);
  if (url.origin !== location.origin || url.pathname !== '/watch') return null;
  if (url.searchParams.get('list') !== 'WL') return null;
  url.searchParams.delete('list');
  url.searchParams.delete('index');
  return url.href;
}

// Pagina caricata direttamente con list=WL (nuova scheda, link esterno, ricarica): la sostituisco subito, prima
// che il video parta. replace() non lascia in cronologia l'indirizzo con la playlist, così Indietro non ci torna.
const watchLaterFreeStartUrl = watchLaterFreeUrl(location.href);
if (watchLaterFreeStartUrl) location.replace(watchLaterFreeStartUrl);

// Clic su un video con list=WL: lo intercetto prima di YouTube (fase di cattura, listener registrato a
// document_start) e apro direttamente l'indirizzo pulito. La navigazione interna con la playlist non parte
// nemmeno, la pagina si carica una volta sola e Indietro torna alla pagina di partenza.
window.addEventListener('click', e => {
  if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  for (const el of e.composedPath()) {
    if (!(el instanceof Element)) return;
    if (el instanceof HTMLAnchorElement) {
      if (!el.hasAttribute('href')) return;
      const cleanUrl = watchLaterFreeUrl(el.href);
      if (!cleanUrl) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      location.assign(cleanUrl);
      return;
    }
    // Pulsanti dentro la miniatura (es. "Aggiungi alla coda"): li lascio gestire a YouTube
    if (el.matches('button, [role="button"], ytd-thumbnail-overlay-toggle-button-renderer')) return;
  }
}, true);

// Rete di sicurezza: se una navigazione interna arriva comunque su un video con list=WL (non partita da un clic,
// es. scorciatoie da tastiera), ricarico con l'indirizzo pulito
document.addEventListener('yt-navigate-finish', () => {
  const cleanUrl = watchLaterFreeUrl(location.href);
  if (cleanUrl) location.replace(cleanUrl);
});
