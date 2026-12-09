const SUBS_PATH = '/feed/subscriptions';

const SUBS_TITLES_TO_REMOVE = ['most relevant', 'i più rilevanti', 'più rilevanti'];

const SIDEBAR_SECTION_TITLES_TO_REMOVE = [
  'explore', 'esplora',
  'more from youtube', 'altri prodotti youtube', 'altri prodotti di youtube'
];

const PLAYLISTS_ICON_SVG = `<span class="yt-icon-shape style-scope yt-icon ytSpecIconShapeHost"><div style="width: 100%; height: 100%; display: block; fill: currentcolor;"><svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" focusable="false" aria-hidden="true" style="pointer-events: none; display: inherit; width: 100%; height: 100%;"><path d="M16 15.395a.5.5 0 01.762-.426L22.5 18.5l-5.738 3.531a.5.5 0 01-.762-.425v-6.212ZM14 19H4a1 1 0 110-2h10v2Zm6-8a1 1 0 110 2H4a1 1 0 110-2h16Zm0-6a1 1 0 110 2H4a1 1 0 010-2h16Z"></path></svg></div></span>`;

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

function cleanSidebar() {
  document.querySelectorAll('ytd-guide-section-renderer').forEach(s => {
    const titleEl = s.querySelector('h3 > yt-formatted-string#guide-section-title');
    if (!titleEl) return;
    const txt = titleEl.textContent.trim().toLowerCase();
    if (SIDEBAR_SECTION_TITLES_TO_REMOVE.includes(txt)) s.remove();
  });
}

function fixSubsEntryAppearance(subsEntry) {
  // Toglie gli attributi che gli danno lo stile da "header collassabile"
  subsEntry.removeAttribute('is-header');
  subsEntry.removeAttribute('is-primary');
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

  // Idempotenza: già spostati
  if (subsEntry.parentElement === homeContainer) return;

  // Salvo le section originali PRIMA di spostare gli entry
  const subsOriginalSection = subsEntry.closest('ytd-guide-section-renderer');
  const youOriginalSection = watchLaterEntry.closest('ytd-guide-section-renderer');

  fixSubsEntryAppearance(subsEntry);

  // Sposto i nodi (preserva tutti i listener Polymer di YouTube)
  homeEntry.after(subsEntry, watchLaterEntry, historyEntry);

  // Rimuovo le section residue ora svuotate
  if (subsOriginalSection) subsOriginalSection.remove();
  if (youOriginalSection && youOriginalSection !== subsOriginalSection) youOriginalSection.remove();

  // Rimuovo Report history (e la sua section)
  const reportHistoryEntry = document.querySelector(
    'ytd-guide-entry-renderer:has(> a#endpoint[href="/reporthistory"])'
  );
  if (reportHistoryEntry) {
    const reportSection = reportHistoryEntry.closest('ytd-guide-section-renderer');
    if (reportSection) reportSection.remove();
    else reportHistoryEntry.remove();
  }
}

function clean() {
  cleanSubscriptionsPage();
  cleanSidebar();
  reorganizeSidebar();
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
