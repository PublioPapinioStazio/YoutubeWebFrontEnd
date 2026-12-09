// Zoom delle schede YouTube, applicato solo alla singola scheda (scope 'per-tab'):
// le impostazioni di zoom del browser e gli altri siti restano invariati.
const YT_ZOOM = 0.8;

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg?.type !== 'yt-zoom' || !sender.tab) return;
  applyZoom(sender.tab.id);
});

async function applyZoom(tabId) {
  try {
    // Lo scope 'per-tab' viene azzerato a ogni navigazione: se c'è ancora, lo zoom di questa pagina è già
    // stato impostato (e un eventuale Ctrl +/- o Ctrl 0 dell'utente va rispettato).
    const settings = await chrome.tabs.getZoomSettings(tabId);
    if (settings.scope === 'per-tab') return;
    await chrome.tabs.setZoomSettings(tabId, { mode: 'automatic', scope: 'per-tab' });
    await chrome.tabs.setZoom(tabId, YT_ZOOM);
  } catch (e) {
    // Scheda chiusa o non più disponibile: niente da fare
  }
}
