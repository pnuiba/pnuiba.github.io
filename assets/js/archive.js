window.IbaArchive = (() => {
  const behavior = animate => (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto');
  const readHash = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; } };
  const normalized = text => text.toLocaleLowerCase().replace(/\s+/g, '');

  function tabs({ records, mark, block }) {
    const links = [...document.querySelectorAll('.awards-tab')];
    const sections = [...document.querySelectorAll('.awards-term')];
    if (!sections.length) return null;

    function show(term) {
      if (!sections.some(s => s.dataset.term === term)) term = sections[0].dataset.term;
      sections.forEach(s => { s.hidden = s.dataset.term !== term; });
      for (const link of links) {
        const on = link.dataset.term === term;
        link.classList.toggle('is-active', on);
        if (!on) { link.removeAttribute('aria-current'); continue; }
        link.setAttribute('aria-current', 'true');
        const strip = link.parentElement;
        const outer = strip.getBoundingClientRect();
        const inner = link.getBoundingClientRect();
        if (inner.left < outer.left) strip.scrollLeft += inner.left - outer.left;
        else if (inner.right > outer.right) strip.scrollLeft += inner.right - outer.right;
      }
    }
    const unmark = () => document.querySelectorAll(`${records}.${mark}`).forEach(el => el.classList.remove(mark));

    function select(item, animate) {
      show(item.closest('.awards-term').dataset.term);
      unmark();
      item.classList.add(mark);
      requestAnimationFrame(() => {
        item.focus({ preventScroll: true });
        item.scrollIntoView({ block, behavior: behavior(animate) });
      });
    }

    function showFromHash(event) {
      const id = readHash();
      const target = document.getElementById(id);
      if (target?.matches(records)) select(target, Boolean(event));
      else show(target?.closest('.awards-term')?.dataset.term ?? id);
    }

    for (const link of links) {
      link.addEventListener('click', event => {
        event.preventDefault();
        history.replaceState(null, '', '#' + link.dataset.term);
        unmark();
        show(link.dataset.term);
      });
    }
    addEventListener('hashchange', showFromHash);
    showFromHash();
    return { select };
  }

  function search({ box, items, pick, toggle = null }) {
    if (!box || !items.length) return;
    const input = box.querySelector('input');
    const results = document.getElementById(input.getAttribute('aria-controls'));
    const field = toggle && document.getElementById(toggle.getAttribute('aria-controls'));
    const isOpen = () => !toggle || box.classList.contains('is-open');

    function close(restoreFocus) {
      results.hidden = true;
      if (!toggle) return;
      box.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      field.inert = true;
      if (restoreFocus) toggle.focus();
    }

    function update() {
      const query = normalized(input.value);
      results.replaceChildren();
      results.hidden = !query || !isOpen();
      if (results.hidden) return;
      const matches = items.filter(item => normalized(item.text).includes(query));
      if (!matches.length) {
        const empty = document.createElement('p');
        empty.textContent = '검색 결과가 없습니다.';
        empty.setAttribute('role', 'status');
        results.append(empty);
      }
      for (const item of matches) {
        const button = document.createElement('button');
        button.type = 'button';
        const label = document.createElement('span');
        label.textContent = item.label;
        const meta = document.createElement('small');
        meta.textContent = item.meta;
        button.append(label, meta);
        button.addEventListener('click', () => {
          input.value = '';
          close(false);
          pick(item);
        });
        results.append(button);
      }
    }

    input.addEventListener('input', update);
    input.addEventListener('focus', update);
    box.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (toggle) close(true); else { results.hidden = true; input.focus(); }
        return;
      }
      const buttons = [...results.querySelectorAll('button')];
      if (results.hidden || !buttons.length) return;
      if (event.target === input && (event.key === 'Enter' || event.key === 'ArrowDown')) {
        event.preventDefault();
        if (event.key === 'Enter') buttons[0].click(); else buttons[0].focus();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const index = buttons.indexOf(event.target);
        if (index < 0) return;
        event.preventDefault();
        const next = index + (event.key === 'ArrowDown' ? 1 : -1);
        if (next < 0) input.focus(); else buttons[Math.min(next, buttons.length - 1)].focus();
      }
    });
    toggle?.addEventListener('click', () => {
      if (isOpen()) { close(true); return; }
      box.classList.add('is-open');
      toggle.setAttribute('aria-expanded', 'true');
      field.inert = false;
      input.focus();
    });
    document.addEventListener('pointerdown', event => { if (!box.contains(event.target)) close(false); });
    box.addEventListener('focusout', event => { if (event.relatedTarget && !box.contains(event.relatedTarget)) close(false); });
    box.hidden = false;
  }

  return { tabs, search };
})();
