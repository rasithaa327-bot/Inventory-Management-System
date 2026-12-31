/* ==========================================================================
   StockLedger — Inventory Management Logic (Vanilla JavaScript)
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'stockledger_state_v1';
  const MAX_LOG_ENTRIES = 150;

  const CURRENCY_CONFIG = {
    INR: { locale: 'en-IN', code: 'INR', symbol: '₹' },
    USD: { locale: 'en-US', code: 'USD', symbol: '$' },
    EUR: { locale: 'de-DE', code: 'EUR', symbol: '€' },
    GBP: { locale: 'en-GB', code: 'GBP', symbol: '£' },
  };

  const DEFAULT_ITEMS = [
    {
      id: 'item-1',
      name: 'Mechanical Keyboard (TKL)',
      sku: 'PER-1042',
      category: 'Peripherals',
      supplier: 'KeyCraft Systems',
      location: 'Aisle A-04',
      quantity: 28,
      reorderLevel: 10,
      price: 4499,
      notes: 'Tactile brown switches, USB-C detachable cable',
      updatedAt: new Date(Date.now() - 1000 * 60 * 140).toISOString(),
    },
    {
      id: 'item-2',
      name: '27" 4K IPS Monitor',
      sku: 'ELC-2088',
      category: 'Electronics',
      supplier: 'OptiView Displays',
      location: 'Aisle B-01',
      quantity: 6,
      reorderLevel: 8,
      price: 28500,
      notes: 'Includes HDMI 2.1 and DisplayPort cables',
      updatedAt: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
    },
    {
      id: 'item-3',
      name: 'USB-C 7-in-1 Hub',
      sku: 'ACC-3115',
      category: 'Accessories',
      supplier: 'PortLink Global',
      location: 'Bin C-12',
      quantity: 44,
      reorderLevel: 15,
      price: 2299,
      notes: '100W PD pass-through, Gigabit Ethernet',
      updatedAt: new Date(Date.now() - 1000 * 60 * 320).toISOString(),
    },
    {
      id: 'item-4',
      name: 'Ergonomic Mesh Office Chair',
      sku: 'FRN-4010',
      category: 'Furniture',
      supplier: 'ErgoSeat India',
      location: 'Bay D-03',
      quantity: 0,
      reorderLevel: 5,
      price: 16900,
      notes: 'Backordered — next shipment ETA 7 days',
      updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
    },
    {
      id: 'item-5',
      name: 'Corrugated Shipping Box (Medium)',
      sku: 'PKG-5024',
      category: 'Packaging',
      supplier: 'PackRight Mills',
      location: 'Zone E-01',
      quantity: 185,
      reorderLevel: 60,
      price: 42,
      notes: '3-ply kraft 40×30×25 cm',
      updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 28).toISOString(),
    },
    {
      id: 'item-6',
      name: 'Wireless Barcode Scanner',
      sku: 'ELC-2190',
      category: 'Electronics',
      supplier: 'ScanTech Corp',
      location: 'Bin B-07',
      quantity: 4,
      reorderLevel: 6,
      price: 3850,
      notes: '2D QR capable with charging cradle',
      updatedAt: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
    },
    {
      id: 'item-7',
      name: 'Thermal Label Roll (4×6 in)',
      sku: 'OFF-6012',
      category: 'Office Supplies',
      supplier: 'PrintFlow Traders',
      location: 'Bin C-03',
      quantity: 32,
      reorderLevel: 20,
      price: 320,
      notes: '500 direct-thermal labels per roll',
      updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    },
    {
      id: 'item-8',
      name: 'Laptop Riser Stand (Aluminum)',
      sku: 'ACC-3208',
      category: 'Accessories',
      supplier: 'DeskCraft Studio',
      location: 'Aisle A-09',
      quantity: 9,
      reorderLevel: 10,
      price: 1650,
      notes: 'Adjustable height up to 160 mm',
      updatedAt: new Date(Date.now() - 1000 * 60 * 210).toISOString(),
    },
  ];

  const DEFAULT_LOGS = [
    {
      id: 'log-1',
      timestamp: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
      type: 'adjust',
      itemName: 'Wireless Barcode Scanner',
      sku: 'ELC-2190',
      delta: -2,
      details: 'Stock count adjusted (6 → 4)',
    },
    {
      id: 'log-2',
      timestamp: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
      type: 'adjust',
      itemName: '27" 4K IPS Monitor',
      sku: 'ELC-2088',
      delta: -1,
      details: 'Dispatched for fulfillment (7 → 6)',
    },
    {
      id: 'log-3',
      timestamp: new Date(Date.now() - 1000 * 60 * 140).toISOString(),
      type: 'add',
      itemName: 'Mechanical Keyboard (TKL)',
      sku: 'PER-1042',
      delta: 28,
      details: 'Initial stock received',
    },
  ];

  // Application State
  let state = loadState();
  let ui = {
    tab: 'inventory',
    search: '',
    category: 'all',
    status: 'all',
    sortKey: 'name',
    sortDir: 'asc',
    pendingDeleteId: null,
  };
  let lastDeletedItem = null;

  // DOM References
  const el = {
    currencySelect: document.getElementById('currency-select'),
    themeToggle: document.getElementById('theme-toggle'),
    themeIconMoon: document.getElementById('theme-icon-moon'),
    themeIconSun: document.getElementById('theme-icon-sun'),
    exportCsvBtn: document.getElementById('export-csv-btn'),
    addItemBtn: document.getElementById('add-item-btn'),
    resetDemoBtn: document.getElementById('reset-demo-btn'),

    statSkus: document.getElementById('stat-skus'),
    statCategories: document.getElementById('stat-categories'),
    statUnits: document.getElementById('stat-units'),
    statInStockCount: document.getElementById('stat-instock-count'),
    statValue: document.getElementById('stat-value'),
    statAlerts: document.getElementById('stat-alerts'),
    statAlertMeta: document.getElementById('stat-alert-meta'),
    statAlertBtn: document.getElementById('stat-alert-btn'),

    tabInventory: document.getElementById('tab-inventory'),
    tabActivity: document.getElementById('tab-activity'),
    tabCountInventory: document.getElementById('tab-count-inventory'),
    tabCountActivity: document.getElementById('tab-count-activity'),
    panelInventory: document.getElementById('panel-inventory'),
    panelActivity: document.getElementById('panel-activity'),

    searchInput: document.getElementById('search-input'),
    categoryFilter: document.getElementById('category-filter'),
    statusFilter: document.getElementById('status-filter'),
    clearFiltersBtn: document.getElementById('clear-filters-btn'),

    inventoryTable: document.getElementById('inventory-table'),
    inventoryTbody: document.getElementById('inventory-tbody'),
    emptyState: document.getElementById('empty-state'),
    emptyTitle: document.getElementById('empty-title'),
    emptyDesc: document.getElementById('empty-desc'),
    emptyActionBtn: document.getElementById('empty-action-btn'),
    resultsSummary: document.getElementById('results-summary'),

    clearLogBtn: document.getElementById('clear-log-btn'),
    activityTable: document.getElementById('activity-table'),
    activityTbody: document.getElementById('activity-tbody'),
    activityEmpty: document.getElementById('activity-empty'),

    itemModal: document.getElementById('item-modal'),
    modalTitle: document.getElementById('modal-title'),
    modalCloseBtn: document.getElementById('modal-close-btn'),
    modalCancelBtn: document.getElementById('modal-cancel-btn'),
    itemForm: document.getElementById('item-form'),
    itemId: document.getElementById('item-id'),
    itemName: document.getElementById('item-name'),
    itemSku: document.getElementById('item-sku'),
    genSkuBtn: document.getElementById('gen-sku-btn'),
    itemCategory: document.getElementById('item-category'),
    itemQty: document.getElementById('item-qty'),
    itemReorder: document.getElementById('item-reorder'),
    itemPrice: document.getElementById('item-price'),
    itemLocation: document.getElementById('item-location'),
    itemSupplier: document.getElementById('item-supplier'),
    itemNotes: document.getElementById('item-notes'),

    errName: document.getElementById('err-name'),
    errSku: document.getElementById('err-sku'),
    errCategory: document.getElementById('err-category'),
    errQty: document.getElementById('err-qty'),
    errReorder: document.getElementById('err-reorder'),
    errPrice: document.getElementById('err-price'),

    deleteModal: document.getElementById('delete-modal'),
    deleteMessage: document.getElementById('delete-message'),
    deleteCloseBtn: document.getElementById('delete-close-btn'),
    deleteCancelBtn: document.getElementById('delete-cancel-btn'),
    deleteConfirmBtn: document.getElementById('delete-confirm-btn'),

    toastContainer: document.getElementById('toast-container'),
  };

  /* ------------------------------------------------------------------------
     Storage & Theme Helpers
     ------------------------------------------------------------------------ */
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.items)) {
          return {
            items: parsed.items,
            logs: Array.isArray(parsed.logs) ? parsed.logs : [],
            currency: CURRENCY_CONFIG[parsed.currency] ? parsed.currency : 'INR',
            theme: parsed.theme === 'dark' ? 'dark' : 'light',
          };
        }
      }
    } catch {
      // Fall back to default state when localStorage is unavailable or corrupt.
    }
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    return {
      items: DEFAULT_ITEMS.map((item) => ({ ...item })),
      logs: DEFAULT_LOGS.map((log) => ({ ...log })),
      currency: 'INR',
      theme: prefersDark ? 'dark' : 'light',
    };
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors gracefully.
    }
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const isDark = theme === 'dark';
    el.themeIconMoon.classList.toggle('hidden', isDark);
    el.themeIconSun.classList.toggle('hidden', !isDark);
  }

  /* ------------------------------------------------------------------------
     Domain Helpers
     ------------------------------------------------------------------------ */
  function getStatus(item) {
    if (item.quantity <= 0) return 'out';
    if (item.quantity <= item.reorderLevel) return 'low';
    return 'in';
  }

  function getStatusLabel(status) {
    if (status === 'out') return 'Out of Stock';
    if (status === 'low') return 'Low Stock';
    return 'In Stock';
  }

  function formatMoney(amount) {
    const cfg = CURRENCY_CONFIG[state.currency] || CURRENCY_CONFIG.INR;
    try {
      return new Intl.NumberFormat(cfg.locale, {
        style: 'currency',
        currency: cfg.code,
        maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
      }).format(amount);
    } catch {
      return `${cfg.symbol}${Number(amount).toFixed(2)}`;
    }
  }

  function formatNumber(n) {
    const cfg = CURRENCY_CONFIG[state.currency] || CURRENCY_CONFIG.INR;
    return new Intl.NumberFormat(cfg.locale).format(n);
  }

  function formatRelativeTime(iso) {
    const diffSec = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
    if (diffSec < 60) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function generateSku(category) {
    const prefix = (category || 'ITM')
      .replace(/[^a-zA-Z]/g, '')
      .slice(0, 3)
      .toUpperCase()
      .padEnd(3, 'X');
    let candidate = '';
    do {
      const num = Math.floor(1000 + Math.random() * 9000);
      candidate = `${prefix}-${num}`;
    } while (state.items.some((i) => i.sku.toLowerCase() === candidate.toLowerCase()));
    return candidate;
  }

  function addLog(type, item, delta, details) {
    state.logs.unshift({
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      type,
      itemName: item.name,
      sku: item.sku,
      delta,
      details,
    });
    if (state.logs.length > MAX_LOG_ENTRIES) {
      state.logs.length = MAX_LOG_ENTRIES;
    }
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ------------------------------------------------------------------------
     Filtering & Sorting
     ------------------------------------------------------------------------ */
  function getFilteredItems() {
    const q = ui.search.trim().toLowerCase();
    const list = state.items.filter((item) => {
      if (ui.category !== 'all' && item.category !== ui.category) return false;
      const st = getStatus(item);
      if (ui.status === 'alert' && st === 'in') return false;
      if (ui.status !== 'all' && ui.status !== 'alert' && st !== ui.status) return false;
      if (q) {
        const hay = `${item.name} ${item.sku} ${item.category} ${item.supplier} ${item.location} ${item.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const dir = ui.sortDir === 'asc' ? 1 : -1;
    const statusOrder = { out: 0, low: 1, in: 2 };

    list.sort((a, b) => {
      switch (ui.sortKey) {
        case 'quantity':
          return (a.quantity - b.quantity) * dir;
        case 'price':
          return (a.price - b.price) * dir;
        case 'value':
          return (a.quantity * a.price - b.quantity * b.price) * dir;
        case 'status':
          return (statusOrder[getStatus(a)] - statusOrder[getStatus(b)]) * dir;
        case 'category':
          return a.category.localeCompare(b.category) * dir || a.name.localeCompare(b.name);
        case 'name':
        default:
          return a.name.localeCompare(b.name) * dir;
      }
    });

    return list;
  }

  /* ------------------------------------------------------------------------
     Rendering
     ------------------------------------------------------------------------ */
  function render() {
    renderMetrics();
    renderCategoryOptions();
    renderSortIndicators();
    renderInventoryTable();
    renderActivityTable();

    el.tabCountInventory.textContent = String(state.items.length);
    el.tabCountActivity.textContent = String(state.logs.length);
    el.currencySelect.value = state.currency;

    const hasFilters = Boolean(ui.search.trim() || ui.category !== 'all' || ui.status !== 'all');
    el.clearFiltersBtn.classList.toggle('hidden', !hasFilters);
  }

  function renderMetrics() {
    const categories = new Set(state.items.map((i) => i.category));
    let totalUnits = 0;
    let totalValue = 0;
    let inStock = 0;
    let lowStock = 0;
    let outStock = 0;

    for (const item of state.items) {
      totalUnits += item.quantity;
      totalValue += item.quantity * item.price;
      const st = getStatus(item);
      if (st === 'out') outStock++;
      else if (st === 'low') lowStock++;
      else inStock++;
    }

    const alerts = lowStock + outStock;
    el.statSkus.textContent = formatNumber(state.items.length);
    el.statCategories.textContent = `${categories.size} ${categories.size === 1 ? 'category' : 'categories'}`;
    el.statUnits.textContent = formatNumber(totalUnits);
    el.statInStockCount.textContent = `${inStock} healthy ${inStock === 1 ? 'item' : 'items'}`;
    el.statValue.textContent = formatMoney(totalValue);
    el.statAlerts.textContent = formatNumber(alerts);
    el.statAlerts.classList.toggle('has-alerts', alerts > 0);
    el.statAlertMeta.textContent = `${lowStock} low · ${outStock} out of stock`;
  }

  function renderCategoryOptions() {
    const categories = [...new Set(state.items.map((i) => i.category))].sort((a, b) => a.localeCompare(b));
    if (ui.category !== 'all' && !categories.includes(ui.category)) {
      ui.category = 'all';
    }
    el.categoryFilter.innerHTML =
      '<option value="all">All Categories</option>' +
      categories.map((cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`).join('');
    el.categoryFilter.value = ui.category;
  }

  function renderSortIndicators() {
    document.querySelectorAll('.sort-btn').forEach((btn) => {
      const indicator = btn.querySelector('.sort-indicator');
      if (btn.dataset.sort === ui.sortKey) {
        indicator.textContent = ui.sortDir === 'asc' ? '▲' : '▼';
      } else {
        indicator.textContent = '';
      }
    });
  }

  function renderInventoryTable() {
    const items = getFilteredItems();

    if (items.length === 0) {
      el.inventoryTable.classList.add('hidden');
      el.emptyState.classList.remove('hidden');
      if (state.items.length === 0) {
        el.emptyTitle.textContent = 'Your inventory is empty';
        el.emptyDesc.textContent = 'Add your first product to start tracking quantities and valuations.';
        el.emptyActionBtn.textContent = 'Add First Item';
        el.emptyActionBtn.dataset.mode = 'add';
      } else {
        el.emptyTitle.textContent = 'No matching items';
        el.emptyDesc.textContent = 'Try adjusting your search or filter criteria.';
        el.emptyActionBtn.textContent = 'Clear Filters';
        el.emptyActionBtn.dataset.mode = 'clear';
      }
      el.resultsSummary.textContent = 'Showing 0 items';
      return;
    }

    el.inventoryTable.classList.remove('hidden');
    el.emptyState.classList.add('hidden');

    el.inventoryTbody.innerHTML = items
      .map((item) => {
        const status = getStatus(item);
        const totalValue = item.quantity * item.price;
        const barBase = Math.max(item.reorderLevel * 2.5, 10);
        const pct = item.quantity === 0 ? 0 : Math.min(100, Math.round((item.quantity / barBase) * 100));

        return `
          <tr data-id="${escapeHtml(item.id)}">
            <td>
              <div class="item-primary">${escapeHtml(item.name)}</div>
              <div class="item-sku">${escapeHtml(item.sku)}</div>
            </td>
            <td>
              <span class="category-tag">${escapeHtml(item.category)}</span>
            </td>
            <td>
              <div class="supplier-main">${escapeHtml(item.supplier || '—')}</div>
              ${item.location ? `<div class="supplier-bin">${escapeHtml(item.location)}</div>` : ''}
            </td>
            <td>
              <div class="qty-control">
                <div class="qty-stepper" role="group" aria-label="Adjust quantity for ${escapeHtml(item.name)}">
                  <button type="button" class="qty-btn" data-action="dec" data-id="${escapeHtml(item.id)}" aria-label="Decrease stock" ${item.quantity <= 0 ? 'disabled' : ''}>−</button>
                  <span class="qty-val">${formatNumber(item.quantity)}</span>
                  <button type="button" class="qty-btn" data-action="inc" data-id="${escapeHtml(item.id)}" aria-label="Increase stock">+</button>
                </div>
                <div class="stock-bar" title="Reorder threshold: ${item.reorderLevel}">
                  <div class="stock-bar-fill fill-${status}" style="width: ${pct}%"></div>
                </div>
              </div>
            </td>
            <td class="col-num">${formatMoney(item.price)}</td>
            <td class="col-num" style="font-weight: 560">${formatMoney(totalValue)}</td>
            <td>
              <span class="status-pill status-${status}">
                <span class="status-dot" aria-hidden="true"></span>
                ${getStatusLabel(status)}
              </span>
            </td>
            <td class="col-actions">
              <div class="row-actions">
                <button type="button" class="action-btn" data-action="edit" data-id="${escapeHtml(item.id)}" title="Edit item" aria-label="Edit ${escapeHtml(item.name)}">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                    <path d="m15 5 4 4" />
                  </svg>
                </button>
                <button type="button" class="action-btn delete" data-action="delete" data-id="${escapeHtml(item.id)}" title="Remove item" aria-label="Remove ${escapeHtml(item.name)}">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M3 6h18" />
                    <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                    <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                  </svg>
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    const total = state.items.length;
    el.resultsSummary.textContent =
      items.length === total
        ? `Showing all ${total} ${total === 1 ? 'item' : 'items'}`
        : `Showing ${items.length} of ${total} items`;
  }

  function renderActivityTable() {
    el.clearLogBtn.classList.toggle('hidden', state.logs.length === 0);
    if (state.logs.length === 0) {
      el.activityTable.classList.add('hidden');
      el.activityEmpty.classList.remove('hidden');
      return;
    }

    el.activityTable.classList.remove('hidden');
    el.activityEmpty.classList.add('hidden');

    const badgeMap = {
      add: { label: 'Added', cls: 'event-add' },
      adjust: { label: 'Adjusted', cls: 'event-adjust' },
      edit: { label: 'Updated', cls: 'event-edit' },
      delete: { label: 'Removed', cls: 'event-delete' },
    };

    el.activityTbody.innerHTML = state.logs
      .map((entry) => {
        const meta = badgeMap[entry.type] || { label: entry.type, cls: 'event-adjust' };
        let deltaHtml = '<span class="delta-neutral">—</span>';
        if (typeof entry.delta === 'number' && entry.delta !== 0) {
          const sign = entry.delta > 0 ? '+' : '';
          deltaHtml = `<span class="${entry.delta > 0 ? 'delta-pos' : 'delta-neg'} mono">${sign}${entry.delta}</span>`;
        }
        return `
          <tr>
            <td style="white-space: nowrap; color: var(--text-muted);" title="${escapeHtml(new Date(entry.timestamp).toLocaleString())}">
              ${formatRelativeTime(entry.timestamp)}
            </td>
            <td><span class="event-badge ${meta.cls}">${meta.label}</span></td>
            <td>
              <div class="item-primary">${escapeHtml(entry.itemName)}</div>
              <div class="item-sku">${escapeHtml(entry.sku)}</div>
            </td>
            <td class="col-num">${deltaHtml}</td>
            <td style="color: var(--text-secondary);">${escapeHtml(entry.details)}</td>
          </tr>
        `;
      })
      .join('');
  }

  /* ------------------------------------------------------------------------
     Modals & Forms
     ------------------------------------------------------------------------ */
  function clearFormErrors() {
    [el.errName, el.errSku, el.errCategory, el.errQty, el.errReorder, el.errPrice].forEach((n) => (n.textContent = ''));
    [el.itemName, el.itemSku, el.itemCategory, el.itemQty, el.itemReorder, el.itemPrice].forEach((n) =>
      n.classList.remove('invalid')
    );
  }

  function openItemModal(item = null) {
    clearFormErrors();
    if (item) {
      el.modalTitle.textContent = 'Edit Inventory Item';
      el.itemId.value = item.id;
      el.itemName.value = item.name;
      el.itemSku.value = item.sku;
      el.itemCategory.value = item.category;
      el.itemQty.value = item.quantity;
      el.itemReorder.value = item.reorderLevel;
      el.itemPrice.value = item.price;
      el.itemLocation.value = item.location || '';
      el.itemSupplier.value = item.supplier || '';
      el.itemNotes.value = item.notes || '';
    } else {
      el.modalTitle.textContent = 'Add Inventory Item';
      el.itemForm.reset();
      el.itemId.value = '';
      el.itemQty.value = 0;
      el.itemReorder.value = 10;
      el.itemPrice.value = '';
    }
    el.itemModal.classList.remove('hidden');
    requestAnimationFrame(() => el.itemName.focus());
  }

  function closeItemModal() {
    el.itemModal.classList.add('hidden');
  }

  function openDeleteModal(item) {
    ui.pendingDeleteId = item.id;
    el.deleteMessage.innerHTML = `Remove <strong>${escapeHtml(item.name)}</strong> (<span class="mono">${escapeHtml(item.sku)}</span>) from inventory? You can undo right after removing.`;
    el.deleteModal.classList.remove('hidden');
    requestAnimationFrame(() => el.deleteConfirmBtn.focus());
  }

  function closeDeleteModal() {
    ui.pendingDeleteId = null;
    el.deleteModal.classList.add('hidden');
  }

  function handleFormSubmit(event) {
    event.preventDefault();
    clearFormErrors();

    const id = el.itemId.value.trim();
    const name = el.itemName.value.trim();
    const sku = el.itemSku.value.trim().toUpperCase();
    const category = el.itemCategory.value.trim();
    const qty = Number(el.itemQty.value);
    const reorder = Number(el.itemReorder.value);
    const price = Number(el.itemPrice.value);
    const location = el.itemLocation.value.trim();
    const supplier = el.itemSupplier.value.trim();
    const notes = el.itemNotes.value.trim();

    let valid = true;
    const setErr = (input, errEl, msg) => {
      input.classList.add('invalid');
      errEl.textContent = msg;
      valid = false;
    };

    if (!name) setErr(el.itemName, el.errName, 'Enter an item name.');
    if (!sku) {
      setErr(el.itemSku, el.errSku, 'SKU is required.');
    } else if (state.items.some((i) => i.sku.toLowerCase() === sku.toLowerCase() && i.id !== id)) {
      setErr(el.itemSku, el.errSku, 'Another item already uses this SKU.');
    }
    if (!category) setErr(el.itemCategory, el.errCategory, 'Specify a category.');
    if (!Number.isInteger(qty) || qty < 0) setErr(el.itemQty, el.errQty, 'Use a whole number ≥ 0.');
    if (!Number.isInteger(reorder) || reorder < 0) setErr(el.itemReorder, el.errReorder, 'Use a whole number ≥ 0.');
    if (Number.isNaN(price) || price < 0 || el.itemPrice.value === '') {
      setErr(el.itemPrice, el.errPrice, 'Enter a valid unit price ≥ 0.');
    }

    if (!valid) return;

    const now = new Date().toISOString();

    if (id) {
      const existing = state.items.find((i) => i.id === id);
      if (!existing) return;
      const delta = qty - existing.quantity;
      existing.name = name;
      existing.sku = sku;
      existing.category = category;
      existing.quantity = qty;
      existing.reorderLevel = reorder;
      existing.price = price;
      existing.location = location;
      existing.supplier = supplier;
      existing.notes = notes;
      existing.updatedAt = now;

      addLog('edit', existing, delta, delta !== 0 ? `Updated item & stock (${qty - delta} → ${qty})` : 'Updated item details');
      showToast(`Saved "${name}"`);
    } else {
      const newItem = {
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        sku,
        category,
        quantity: qty,
        reorderLevel: reorder,
        price,
        location,
        supplier,
        notes,
        updatedAt: now,
      };
      state.items.unshift(newItem);
      addLog('add', newItem, qty, 'Added new item to inventory');
      showToast(`Added "${name}"`);
    }

    saveState();
    closeItemModal();
    render();
  }

  /* ------------------------------------------------------------------------
     Actions: Adjust, Delete, Undo, Export, Reset
     ------------------------------------------------------------------------ */
  function adjustQuantity(id, delta) {
    const item = state.items.find((i) => i.id === id);
    if (!item) return;
    const prev = item.quantity;
    const next = Math.max(0, prev + delta);
    if (next === prev) return;
    item.quantity = next;
    item.updatedAt = new Date().toISOString();
    addLog('adjust', item, next - prev, `Stock count adjusted (${prev} → ${next})`);
    saveState();
    render();
  }

  function confirmDelete() {
    if (!ui.pendingDeleteId) return;
    const idx = state.items.findIndex((i) => i.id === ui.pendingDeleteId);
    if (idx === -1) {
      closeDeleteModal();
      return;
    }
    const [removed] = state.items.splice(idx, 1);
    lastDeletedItem = { item: removed, index: idx };
    addLog('delete', removed, -removed.quantity, 'Removed from inventory');
    saveState();
    closeDeleteModal();
    render();

    showToast(`Removed "${removed.name}"`, 'Undo', () => {
      if (!lastDeletedItem) return;
      state.items.splice(Math.min(lastDeletedItem.index, state.items.length), 0, lastDeletedItem.item);
      addLog('add', lastDeletedItem.item, lastDeletedItem.item.quantity, 'Restored removed item');
      lastDeletedItem = null;
      saveState();
      render();
      showToast('Item restored');
    });
  }

  function exportCsv() {
    const rows = getFilteredItems();
    if (rows.length === 0) {
      showToast('No items to export');
      return;
    }
    const csvCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = ['Name', 'SKU', 'Category', 'Supplier', 'Location', 'Quantity', 'Reorder Level', `Unit Price (${state.currency})`, `Total Value (${state.currency})`, 'Status', 'Notes'];
    const lines = [
      headers.map(csvCell).join(','),
      ...rows.map((i) =>
        [
          i.name,
          i.sku,
          i.category,
          i.supplier,
          i.location,
          i.quantity,
          i.reorderLevel,
          i.price,
          i.quantity * i.price,
          getStatusLabel(getStatus(i)),
          i.notes,
        ]
          .map(csvCell)
          .join(',')
      ),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stockledger-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${rows.length} items to CSV`);
  }

  function clearFilters() {
    ui.search = '';
    ui.category = 'all';
    ui.status = 'all';
    el.searchInput.value = '';
    el.categoryFilter.value = 'all';
    el.statusFilter.value = 'all';
    render();
  }

  function switchTab(tab) {
    ui.tab = tab;
    const isInv = tab === 'inventory';
    el.tabInventory.classList.toggle('active', isInv);
    el.tabInventory.setAttribute('aria-selected', String(isInv));
    el.panelInventory.classList.toggle('hidden', !isInv);

    el.tabActivity.classList.toggle('active', !isInv);
    el.tabActivity.setAttribute('aria-selected', String(!isInv));
    el.panelActivity.classList.toggle('hidden', isInv);
  }

  function showToast(message, actionLabel = null, onAction = null) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    const textSpan = document.createElement('span');
    textSpan.textContent = message;
    toast.appendChild(textSpan);

    let timer = null;
    if (actionLabel && typeof onAction === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-action';
      btn.textContent = actionLabel;
      btn.addEventListener('click', () => {
        clearTimeout(timer);
        toast.remove();
        onAction();
      });
      toast.appendChild(btn);
    }

    el.toastContainer.appendChild(toast);
    timer = setTimeout(() => toast.remove(), actionLabel ? 5500 : 2800);
  }

  /* ------------------------------------------------------------------------
     Event Binding
     ------------------------------------------------------------------------ */
  el.themeToggle.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme(state.theme);
    saveState();
  });

  el.currencySelect.addEventListener('change', (e) => {
    state.currency = e.target.value;
    saveState();
    render();
  });

  el.exportCsvBtn.addEventListener('click', exportCsv);
  el.addItemBtn.addEventListener('click', () => openItemModal());

  el.resetDemoBtn.addEventListener('click', () => {
    state.items = DEFAULT_ITEMS.map((item) => ({ ...item }));
    state.logs = DEFAULT_LOGS.map((log) => ({ ...log }));
    clearFilters();
    saveState();
    render();
    showToast('Demo inventory restored');
  });

  el.statAlertBtn.addEventListener('click', () => {
    switchTab('inventory');
    ui.status = ui.status === 'alert' ? 'all' : 'alert';
    el.statusFilter.value = ui.status;
    render();
  });

  el.tabInventory.addEventListener('click', () => switchTab('inventory'));
  el.tabActivity.addEventListener('click', () => switchTab('activity'));

  el.searchInput.addEventListener('input', (e) => {
    ui.search = e.target.value;
    renderInventoryTable();
    const hasFilters = Boolean(ui.search.trim() || ui.category !== 'all' || ui.status !== 'all');
    el.clearFiltersBtn.classList.toggle('hidden', !hasFilters);
  });

  el.categoryFilter.addEventListener('change', (e) => {
    ui.category = e.target.value;
    render();
  });

  el.statusFilter.addEventListener('change', (e) => {
    ui.status = e.target.value;
    render();
  });

  el.clearFiltersBtn.addEventListener('click', clearFilters);

  el.emptyActionBtn.addEventListener('click', () => {
    if (el.emptyActionBtn.dataset.mode === 'add') {
      openItemModal();
    } else {
      clearFilters();
    }
  });

  el.clearLogBtn.addEventListener('click', () => {
    state.logs = [];
    saveState();
    render();
    showToast('Activity log cleared');
  });

  // Sort buttons
  document.querySelectorAll('.sort-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.sort;
      if (ui.sortKey === key) {
        ui.sortDir = ui.sortDir === 'asc' ? 'desc' : 'asc';
      } else {
        ui.sortKey = key;
        ui.sortDir = key === 'quantity' || key === 'price' || key === 'value' ? 'desc' : 'asc';
      }
      render();
    });
  });

  // Delegated row actions
  el.inventoryTbody.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;
    const item = state.items.find((i) => i.id === id);
    if (!item) return;

    if (action === 'inc') adjustQuantity(id, 1);
    else if (action === 'dec') adjustQuantity(id, -1);
    else if (action === 'edit') openItemModal(item);
    else if (action === 'delete') openDeleteModal(item);
  });

  // Item modal
  el.genSkuBtn.addEventListener('click', () => {
    el.itemSku.value = generateSku(el.itemCategory.value);
    el.errSku.textContent = '';
    el.itemSku.classList.remove('invalid');
  });

  el.itemForm.addEventListener('submit', handleFormSubmit);
  el.modalCloseBtn.addEventListener('click', closeItemModal);
  el.modalCancelBtn.addEventListener('click', closeItemModal);
  el.itemModal.addEventListener('click', (e) => {
    if (e.target === el.itemModal) closeItemModal();
  });

  // Delete modal
  el.deleteCloseBtn.addEventListener('click', closeDeleteModal);
  el.deleteCancelBtn.addEventListener('click', closeDeleteModal);
  el.deleteConfirmBtn.addEventListener('click', confirmDelete);
  el.deleteModal.addEventListener('click', (e) => {
    if (e.target === el.deleteModal) closeDeleteModal();
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!el.itemModal.classList.contains('hidden')) closeItemModal();
      if (!el.deleteModal.classList.contains('hidden')) closeDeleteModal();
    } else if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA' && el.itemModal.classList.contains('hidden')) {
      e.preventDefault();
      switchTab('inventory');
      el.searchInput.focus();
    }
  });

  // Initial render
  applyTheme(state.theme);
  render();
})();
