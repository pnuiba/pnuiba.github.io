(() => {
  const api = document.currentScript?.dataset.api?.replace(/\/$/, '');
  if (!api) return;
  const box = document.querySelector('[data-visit-counter]');
  const HEARTBEAT = 60 * 1000;

  function stored(storage, key, fallback) {
    try { return JSON.parse(storage.getItem(key)) ?? fallback; } catch { return fallback; }
  }
  function store(storage, key, value) {
    try { storage.setItem(key, JSON.stringify(value)); } catch { }
  }

  let visitorId = stored(localStorage, 'iba-visitor-id', null);
  if (!visitorId) store(localStorage, 'iba-visitor-id', (visitorId = crypto.randomUUID()));
  const trail = stored(sessionStorage, 'iba-visit-trail', []);
  if (trail.at(-1) !== location.pathname) trail.push(location.pathname);
  store(sessionStorage, 'iba-visit-trail', trail.slice(-24));

  function render(stats) {
    if (!box) return;
    for (const key of ['online', 'today', 'total']) {
      box.querySelector(`[data-visits="${key}"]`).textContent = (Number(stats[key]) || 0).toLocaleString('en-US');
    }
    box.hidden = false;
  }

  let timer = 0;
  async function report() {
    clearTimeout(timer);
    if (document.hidden) return;
    try {
      const response = await fetch(`${api}/api/visits`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitorId, trail: trail.slice(-24) }),
      });
      if (response.ok) render(await response.json());
    } catch { }
    timer = setTimeout(report, HEARTBEAT);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) report(); });
  report();
})();
