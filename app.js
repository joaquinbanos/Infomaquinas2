// INFOMAQUINAS — tabla por años (0km + últimos 20)
// Filtros con selects dependientes: Marca • Modelo • Versión
const state = {
  data: { items: [], updatedAt: null, currency: 'USD' },
  category: 'Sembradoras',
  filters: { brand: '', model: '', version: '', lineCount: '' },
};
const els = {
  tabs: () => document.querySelectorAll('.tab'),
  brandSelect: document.getElementById('brandSelect'),
  modelSelect: document.getElementById('modelSelect'),
  versionSelect: document.getElementById('versionSelect'),
  lineCountSelect: document.getElementById('lineCountSelect'),
  lineCountGroup: document.getElementById('lineCountFilter'),
  menuToggle: document.querySelector('.menu-toggle'),
  siteNav: document.getElementById('primaryNav'),
  tableBody: document.querySelector('#results tbody'),
  empty: document.getElementById('emptyState'),
  updatedAt: document.getElementById('updatedAt'),
  headerRow: document.getElementById('headerRow'),
  categoryNote: document.getElementById('categoryNote'),
};
const categoryNotes = {
  Sembradoras: {
    title: 'Condiciones Generales Sembradoras',
    items: [
      'Precios en d&oacute;lares sin IVA.',
      'Precios correspondientes a m&aacute;quinas con uso normal para su antig&uuml;edad y que no requieren reparaciones extraordinarias.',
      'Kit de monitoreo incorporado en todos los modelos.',
      'Kit alfalfero no incluido. Sumar 4% al valor de la m&aacute;quina en caso de incluirlo.',
      'Todas las m&aacute;quinas son de fertilizaci&oacute;n simple en l&iacute;nea.',
    ],
  },
};
async function loadData() {
  try {
    const res = await fetch('prices.json', { cache: 'no-store' });
    const json = await res.json();
    state.data = json;
    els.updatedAt.textContent = `Actualizado: ${json.updatedAt || '-'}`;
    refreshAll();
  } catch (e) {
    console.error('Error cargando datos', e);
    els.updatedAt.textContent = 'No se pudo cargar data/prices.json';
  }
}

function refreshAll() {
  buildBrandOptions();
  buildModelOptions();
  buildVersionOptions();
  buildLineCountOptions();
  toggleLineCountFilter();
  renderHeader();
  render();
  renderCategoryNote();
}

function inCategory() {
  return state.data.items.filter(i => i.category === state.category);
}

function buildBrandOptions() {
  const brands = [...new Set(inCategory().map(i => i.brand))].sort();
  fillSelect(els.brandSelect, ['Todas', ...brands], ['', ...brands], state.filters.brand);
}

function buildModelOptions() {
  const models = [...new Set(
    inCategory()
      .filter(i => (!state.filters.brand || i.brand === state.filters.brand))
      .map(i => i.model)
  )].sort();
  fillSelect(els.modelSelect, ['Todos', ...models], ['', ...models], state.filters.model);
}

function buildVersionOptions() {
  const versions = [...new Set(
    inCategory().filter(i =>
      (!state.filters.brand || i.brand === state.filters.brand) &&
      (!state.filters.model || i.model === state.filters.model)
    ).map(i => i.version || '')
  )].filter(Boolean).sort();
  fillSelect(els.versionSelect, ['Todas', ...versions], ['', ...versions], state.filters.version);
}

function buildLineCountOptions() {
  if (!els.lineCountSelect) return;
  if (!shouldShowLineCount()) {
    state.filters.lineCount = '';
    fillSelect(els.lineCountSelect, ['Todas'], [''], '');
    return;
  }
  const items = inCategory().filter(i =>
    (!state.filters.brand || i.brand === state.filters.brand) &&
    (!state.filters.model || i.model === state.filters.model) &&
    (!state.filters.version || (i.version || '') === state.filters.version)
  );
  const counts = [...new Set(items
    .map(extractLineCountValue)
    .filter((val) => val !== null)
  )].sort((a, b) => a - b);
  const available = new Set(counts.map((c) => String(c)));
  if (state.filters.lineCount && !available.has(state.filters.lineCount)) {
    state.filters.lineCount = '';
  }
  const labels = ['Todas', ...counts.map((c) => String(c))];
  const values = ['', ...counts.map((c) => String(c))];
  fillSelect(els.lineCountSelect, labels, values, state.filters.lineCount);
}

function fillSelect(selectEl, labels, values, selectedVal) {
  const opts = labels.map((label, idx) => {
    const val = String(values[idx]);
    const sel = selectedVal !== undefined && String(selectedVal) === val ? ' selected' : '';
    return `<option value="${val}"${sel}>${label}</option>`;
  }).join('');
  selectEl.innerHTML = opts;
  // Mejora visual: dropdown moderno y redondo
  enhanceSelect(selectEl);
}

function toggleLineCountFilter() {
  if (!els.lineCountGroup || !els.lineCountSelect) return;
  const show = shouldShowLineCount();
  els.lineCountGroup.hidden = !show;
  els.lineCountGroup.style.display = show ? '' : 'none';
  const custom = els.lineCountSelect.nextElementSibling;
  if (custom && custom.classList.contains('custom-select')) {
    custom.hidden = !show;
    custom.style.display = show ? '' : 'none';
  }
  if (!show) {
    state.filters.lineCount = '';
    els.lineCountSelect.value = '';
  }
}

function setMenuOpen(isOpen) {
  if (!els.menuToggle || !els.siteNav) return;
  els.menuToggle.setAttribute('aria-expanded', String(isOpen));
  els.siteNav.classList.toggle('is-open', isOpen);
}

function toggleMenu() {
  if (!els.menuToggle) return;
  const expanded = els.menuToggle.getAttribute('aria-expanded') === 'true';
  setMenuOpen(!expanded);
}

function applyFilters(items) {
  return items.filter((i) => {
    if (i.category !== state.category) return false;
    if (state.filters.brand && i.brand !== state.filters.brand) return false;
    if (state.filters.model && i.model !== state.filters.model) return false;
    if (state.filters.version && (i.version || '') !== state.filters.version) return false;
    if (state.filters.lineCount && shouldShowLineCount()) {
      const lineValue = extractLineCountValue(i);
      if (lineValue === null || String(lineValue) !== state.filters.lineCount) return false;
    }
    return true;
  });
}

function getColumns() {
  const cols = ['0km'];
  const now = new Date().getFullYear();
  for (let y = now - 1; y >= now - 20; y--) cols.push(String(y));
  return cols;
}

function formatUSD(n) {
  // Mostrar sin símbolo de moneda y con puntos como separador de miles
  if (n === undefined || n === null || n === '') return '-';
  const v = Number(n);
  if (Number.isNaN(v)) return '-';
  if (v === 0) return '';
  return new Intl.NumberFormat('es-ES', {
    useGrouping: true,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(v);
}

function extractLineCountValue(row) {
  const override = row.lineCount ?? row.cantLineas ?? row.cant_lineas;
  if (override === undefined || override === null || override === '') return null;
  const num = Number(override);
  if (Number.isNaN(num) || num <= 0) return null;
  return num;
}

function getLineCount(row) {
  const value = extractLineCountValue(row);
  if (value !== null) return String(value);
  return '-';
}

function shouldShowLineCount() {
  return state.category === 'Sembradoras';
}

function renderHeader() {
  const cols = getColumns();
  const showLineCount = shouldShowLineCount();
  const base = [
    { label: 'Marca', className: 'sticky-col sticky-col-1' },
    { label: 'Modelo', className: 'sticky-col sticky-col-2' },
    { label: 'Versi\u00f3n', className: 'sticky-col sticky-col-3' },
  ];
  if (showLineCount) base.push({ label: 'Cant. Lineas', className: 'center col-lines' });
  base.push({ label: 'Moneda', className: 'center col-currency' });
  els.headerRow.innerHTML = [
    ...base.map(({ label, className }) => {
      const classAttr = className ? ` class="${className}"` : '';
      return `<th${classAttr}>${label}</th>`;
    }),
    ...cols.map(h => `<th class="right">${h}</th>`)
  ].join('');
}

function render() {
  const items = applyFilters(state.data.items);
  const cols = getColumns();
  const showLineCount = shouldShowLineCount();
  const baseColumnCount = showLineCount ? 5 : 4;
  const byBrand = groupBy(items, i => i.brand);
  let html = '';
  Object.keys(byBrand).sort().forEach(brand => {
    const itemsBrand = byBrand[brand];
    html += `<tr class="group-brand"><td colspan="${baseColumnCount + cols.length}">${brand}</td></tr>`;
    itemsBrand.sort((a,b)=> a.model.localeCompare(b.model)).forEach(row => {
      const currencyValue = row.currency || state.data.currency;
      const currencyLabel = currencyValue ? String(currencyValue).toUpperCase() : '-';
      const cells = cols.map(c => formatUSD(row.prices?.[c]));
      const lineCell = showLineCount ? `<td class="center col-lines">${getLineCount(row)}</td>` : '';
      html += `<tr>
        <td class="sticky-col sticky-col-1">${row.brand}</td>
        <td class="sticky-col sticky-col-2">${row.model}</td>
        <td class="sticky-col sticky-col-3">${row.version || '-'}</td>
        ${lineCell}
        <td class="center col-currency">${currencyLabel}</td>
        ${cells.map(v => `<td class="right">${v}</td>`).join('')}
      </tr>`;
    });
  });
  els.tableBody.innerHTML = html;
  els.empty.hidden = items.length !== 0;
  scheduleStickyOffsets();
}

function renderCategoryNote() {
  if (!els.categoryNote) return;
  const note = categoryNotes[state.category];
  if (!note) {
    els.categoryNote.hidden = true;
    els.categoryNote.innerHTML = '';
    return;
  }
  const listItems = note.items.map(item => `<li>${item}</li>`).join('');
  els.categoryNote.innerHTML = `<strong>${note.title}:</strong><ul>${listItems}</ul>`;
  els.categoryNote.hidden = false;
}

function updateStickyOffsets() {
  const root = document.documentElement;
  const selectors = ['.sticky-col-1', '.sticky-col-2', '.sticky-col-3'];
  let offset = 0;
  selectors.forEach((selector, idx) => {
    const cell = els.headerRow?.querySelector(selector);
    if (!cell) return;
    const width = cell.offsetWidth;
    root.style.setProperty(`--sticky-col-${idx + 1}-left`, `${offset}px`);
    offset += width;
  });
}

function scheduleStickyOffsets() {
  const run = () => updateStickyOffsets();
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(run);
  } else {
    setTimeout(run, 0);
  }
}

function groupBy(arr, getKey) {
  return arr.reduce((acc, it) => {
    const k = getKey(it);
    (acc[k] ||= []).push(it);
    return acc;
  }, {});
}

function wire() {
  if (els.menuToggle && els.siteNav) {
    els.menuToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMenu();
    });
    els.siteNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setMenuOpen(false));
    });
  }
  // Tabs
  els.tabs().forEach(btn => {
    btn.addEventListener('click', () => {
      els.tabs().forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.category = btn.dataset.category;
      state.filters = { brand: '', model: '', version: '', lineCount: '' };
      refreshAll();
      setMenuOpen(false);
    });
  });
  // Selects
  els.brandSelect.addEventListener('change', (e) => {
    state.filters.brand = e.target.value;
    state.filters.model = '';
    state.filters.version = '';
    buildModelOptions();
    buildVersionOptions();
    buildLineCountOptions();
    render();
  });
  els.modelSelect.addEventListener('change', (e) => {
    state.filters.model = e.target.value;
    state.filters.version = '';
    buildVersionOptions();
    buildLineCountOptions();
    render();
  });
  els.versionSelect.addEventListener('change', (e) => {
    state.filters.version = e.target.value;
    buildLineCountOptions();
    render();
  });
  if (els.lineCountSelect) {
    els.lineCountSelect.addEventListener('change', (e) => {
      state.filters.lineCount = e.target.value;
      render();
    });
  }
  // Importación manual deshabilitada (UI removida)
  const onResize = () => {
    scheduleStickyOffsets();
    if (window.innerWidth > 768) setMenuOpen(false);
  };
  window.addEventListener('resize', onResize);
}
wire();
loadData();
// ---------------- UI personalizada para selects (moderno) ----------------
let openCustomSelect = null;
document.addEventListener('click', () => {
  if (openCustomSelect) {
    openCustomSelect.classList.remove('open');
    openCustomSelect = null;
  }
});

function enhanceSelect(selectEl) {
  // Evitar duplicados si ya fue mejorado
  if (selectEl.nextElementSibling && selectEl.nextElementSibling.classList?.contains('custom-select')) {
    selectEl.nextElementSibling.remove();
  }
  // Oculta el select nativo
  selectEl.classList.add('select-hidden');
  const wrap = document.createElement('div');
  wrap.className = 'custom-select';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'custom-select__button';
  btn.setAttribute('aria-haspopup', 'listbox');
  const list = document.createElement('div');
  list.className = 'custom-select__options';
  list.setAttribute('role', 'listbox');
  const options = Array.from(selectEl.options || []);
  const selectedIdx = Math.max(0, selectEl.selectedIndex);
  btn.textContent = options[selectedIdx] ? options[selectedIdx].text : '';
  options.forEach((opt) => {
    const item = document.createElement('div');
    item.className = 'custom-select__option' + (opt.selected ? ' selected' : '');
    item.dataset.value = String(opt.value);
    item.textContent = opt.text;
    item.addEventListener('click', (e) => {
      e.stopPropagation();
      selectEl.value = opt.value;
      btn.textContent = opt.text;
      list.querySelectorAll('.custom-select__option').forEach(el => el.classList.remove('selected'));
      item.classList.add('selected');
      selectEl.dispatchEvent(new Event('change', { bubbles: true }));
      wrap.classList.remove('open');
      openCustomSelect = null;
    });
    list.appendChild(item);
  });
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (openCustomSelect && openCustomSelect !== wrap) openCustomSelect.classList.remove('open');
    wrap.classList.toggle('open');
    openCustomSelect = wrap.classList.contains('open') ? wrap : null;
  });
  wrap.appendChild(btn);
  wrap.appendChild(list);
  selectEl.insertAdjacentElement('afterend', wrap);
}
