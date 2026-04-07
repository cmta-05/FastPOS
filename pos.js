/**
 * pos.js — POS Core Logic
 * Handles menu display, cart management, event handling,
 * payment processing, and product management.
 * ============================================================
 */

const POS = (() => {

  // ── State ─────────────────────────────────────────────────
  let cart            = [];
  let currentCategory = 'BURGERS';
  let currentSearch   = '';
  let paymentMode     = 'cash';
  let discountPct     = 0;
  const TAX_RATE      = 0.08;

  // ── Derived Totals ────────────────────────────────────────
  function calcTotals() {
    const subtotal  = cart.reduce((s, i) => s + i.qty * i.price, 0);
    const discount  = subtotal * (discountPct / 100);
    const taxable   = subtotal - discount;
    const tax       = taxable * TAX_RATE;
    const total     = taxable + tax;
    return { subtotal, discount, tax, total };
  }

  // ── Category Tabs ─────────────────────────────────────────
  function buildCategoryTabs() {
    const products   = DB.getProducts();
    const categories = [...new Set(products.map(p => p.category))];
    const container  = document.getElementById('categoryTabs');

    container.innerHTML = '';

    categories.forEach(cat => {
      const btn = document.createElement('button');
      btn.className = 'cat-tab' + (cat === currentCategory ? ' active' : '');
      btn.textContent = cat;
      btn.dataset.cat = cat;

      // Delegated event — will be handled by container listener
      container.appendChild(btn);
    });
  }

  // ── Menu Grid ─────────────────────────────────────────────
  function renderMenu() {
    let products = DB.getProducts().filter(p => p.category === currentCategory);

    if (currentSearch) {
      const q = currentSearch.toLowerCase();
      products = products.filter(p => p.name.toLowerCase().includes(q));
    }

    const grid = document.getElementById('menuGrid');
    grid.innerHTML = '';

    if (!products.length) {
      grid.innerHTML = '<div class="no-data">No items found</div>';
      return;
    }

    products.forEach(p => {
      const card = document.createElement('div');
      const outOfStock = p.stock <= 0;
      card.className = 'menu-card' + (outOfStock ? ' out-of-stock' : '');
      card.dataset.productId = p.id;

      const stockClass = p.stock <= 5 ? 'card-stock low' : 'card-stock';
      const stockLabel = outOfStock ? 'OUT OF STOCK' : `Stock: ${p.stock}`;

      card.innerHTML = `
        <div class="card-name">${escHtml(p.name)}</div>
        <div class="card-price">₱${p.price.toFixed(2)}</div>
        <div class="${stockClass}">${stockLabel}</div>
      `;

      grid.appendChild(card);
    });
  }

  // ── Cart ──────────────────────────────────────────────────
  function addToCart(productId) {
    const products = DB.getProducts();
    const product  = products.find(p => p.id === productId);
    if (!product) return;
    if (product.stock <= 0) { showToast('Out of stock!', 'error'); return; }

    const existing = cart.find(i => i.id === productId);
    const inCart   = existing ? existing.qty : 0;

    if (inCart >= product.stock) {
      showToast('Not enough stock!', 'warn');
      return;
    }

    if (existing) {
      existing.qty++;
    } else {
      cart.push({ id: product.id, name: product.name, price: product.price, qty: 1 });
    }

    renderCart();
    showToast(`${product.name} added`, 'success');
  }

  function changeQty(productId, delta) {
    const item = cart.find(i => i.id === productId);
    if (!item) return;

    item.qty += delta;

    if (item.qty <= 0) {
      cart = cart.filter(i => i.id !== productId);
    }

    renderCart();
  }

  function renderCart() {
    const container = document.getElementById('cartItems');
    const empty     = document.getElementById('emptyCart');
    const badge     = document.getElementById('orderBadge');

    container.innerHTML = '';

    if (!cart.length) {
      container.appendChild(empty);
      empty.classList.remove('hidden');
      badge.classList.add('hidden');
      updateSummary();
      return;
    }

    empty.classList.add('hidden');
    badge.classList.remove('hidden');
    badge.textContent = cart.reduce((s, i) => s + i.qty, 0);

    cart.forEach(item => {
      const div = document.createElement('div');
      div.className = 'cart-item';
      div.innerHTML = `
        <div class="cart-item-name" title="${escHtml(item.name)}">${escHtml(item.name)}</div>
        <div class="cart-qty-controls">
          <button class="qty-btn" data-action="dec" data-id="${item.id}">−</button>
          <span class="qty-num">${item.qty}</span>
          <button class="qty-btn" data-action="inc" data-id="${item.id}">+</button>
        </div>
        <div class="cart-item-price">₱${(item.qty * item.price).toFixed(2)}</div>
      `;
      container.appendChild(div);
    });

    updateSummary();
  }

  function updateSummary() {
    const { subtotal, discount, tax, total } = calcTotals();
    document.getElementById('subtotal').textContent       = `₱${subtotal.toFixed(2)}`;
    document.getElementById('discountDisplay').textContent = `−₱${discount.toFixed(2)}`;
    document.getElementById('taxDisplay').textContent      = `₱${tax.toFixed(2)}`;
    document.getElementById('totalDisplay').textContent    = `₱${total.toFixed(2)}`;
  }

  // ── Payment ───────────────────────────────────────────────
  function handlePayment() {
    if (!cart.length) {
      showToast('Cart is empty!', 'error');
      return;
    }

    const { total } = calcTotals();
    document.getElementById('payModalTotal').textContent = `₱${total.toFixed(2)}`;
    document.getElementById('cashTendered').value        = '';
    document.getElementById('changeAmt').textContent     = '₱0.00';

    // Only show cash input for cash mode
    const cashWrap = document.getElementById('cashInputWrap');
    cashWrap.style.display = paymentMode === 'cash' ? 'block' : 'none';

    document.getElementById('paymentModal').classList.remove('hidden');
    if (paymentMode === 'cash') {
      setTimeout(() => document.getElementById('cashTendered').focus(), 100);
    }
  }

  function calcChange() {
    const { total } = calcTotals();
    const tendered  = parseFloat(document.getElementById('cashTendered').value) || 0;
    const change    = tendered - total;
    document.getElementById('changeAmt').textContent = change >= 0
      ? `₱${change.toFixed(2)}`
      : `−₱${Math.abs(change).toFixed(2)}`;
    document.getElementById('changeAmt').style.color = change >= 0
      ? 'var(--accent)' : 'var(--danger)';
  }

  function confirmPayment() {
    const { subtotal, discount, tax, total } = calcTotals();

    // Validate cash payment
    if (paymentMode === 'cash') {
      const tendered = parseFloat(document.getElementById('cashTendered').value);
      if (isNaN(tendered) || tendered < 0) {
        showToast('Enter a valid cash amount', 'error');
        return;
      }
      if (tendered < total) {
        showToast('Cash tendered is insufficient!', 'error');
        return;
      }
    }

    const tendered = paymentMode === 'cash'
      ? parseFloat(document.getElementById('cashTendered').value)
      : total;

    const txnNum = DB.nextTxnNumber();

    const order = {
      txn:      txnNum,
      items:    cart.map(i => ({ ...i })),
      subtotal,
      discount,
      discountPct,
      tax,
      total,
      tendered,
      change:   tendered - total,
      payment:  paymentMode,
      date:     new Date().toLocaleString('en-PH'),
      timestamp: Date.now(),
    };

    // Decrement stock
    cart.forEach(item => DB.decrementStock(item.id, item.qty));

    DB.saveOrder(order);
    closePaymentModal();

    // Print receipt
    PRINT.receipt(order);

    // Reset
    cart        = [];
    discountPct = 0;
    document.getElementById('discountInput').value = '0';
    document.getElementById('txnNumber').textContent = DB.nextTxnNumber().toString().replace(/\D/g, '');

    renderCart();
    renderMenu();
    updateTxnDisplay();

    showToast(`Order #${txnNum} completed!`);
  }

  function handleVoid() {
    if (!cart.length) { showToast('Cart is already empty', 'warn'); return; }
    if (!confirm('Void current order?')) return;
    cart        = [];
    discountPct = 0;
    document.getElementById('discountInput').value = '0';
    renderCart();
    showToast('Order voided', 'warn');
  }

  function closePaymentModal() {
    document.getElementById('paymentModal').classList.add('hidden');
  }

  function selectPayMode(btn) {
    document.querySelectorAll('.pay-mode').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    paymentMode = btn.dataset.mode;
  }

  function applyDiscount() {
    const val = parseFloat(document.getElementById('discountInput').value);
    if (isNaN(val) || val < 0) {
      discountPct = 0;
      document.getElementById('discountInput').value = '0';
      showToast('Invalid discount value', 'error');
    } else if (val > 100) {
      discountPct = 100;
      document.getElementById('discountInput').value = '100';
    } else {
      discountPct = val;
    }
    updateSummary();
  }

  // ── Product Management ────────────────────────────────────
  function renderProductsTable() {
    const products = DB.getProducts();
    const tbody    = document.getElementById('productsBody');
    tbody.innerHTML = '';

    if (!products.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="no-data">No products found</td></tr>';
      return;
    }

    products.forEach(p => {
      const tr = document.createElement('tr');

      let stockClass = 'stock-ok';
      if (p.stock <= 0)  stockClass = 'stock-out';
      else if (p.stock <= 5) stockClass = 'stock-low';

      tr.innerHTML = `
        <td>${escHtml(p.name)}</td>
        <td>${escHtml(p.category)}</td>
        <td class="mono">₱${p.price.toFixed(2)}</td>
        <td><span class="stock-badge ${stockClass}">${p.stock}</span></td>
        <td>
          <button class="tbl-btn edit" data-action="edit-product" data-id="${p.id}">Edit</button>
          <button class="tbl-btn del"  data-action="del-product"  data-id="${p.id}">Delete</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  function openProductModal(id) {
    const modal = document.getElementById('productModal');
    document.getElementById('editProductId').value = id || '';
    document.getElementById('modalTitle').textContent = id ? 'Edit Product' : 'Add Product';

    if (id) {
      const p = DB.getProducts().find(p => p.id === id);
      if (!p) return;
      document.getElementById('pName').value     = p.name;
      document.getElementById('pCategory').value = p.category;
      document.getElementById('pPrice').value    = p.price;
      document.getElementById('pStock').value    = p.stock;
    } else {
      document.getElementById('pName').value     = '';
      document.getElementById('pCategory').value = '';
      document.getElementById('pPrice').value    = '';
      document.getElementById('pStock').value    = '99';
    }

    modal.classList.remove('hidden');
    setTimeout(() => document.getElementById('pName').focus(), 100);
  }

  function closeProductModal() {
    document.getElementById('productModal').classList.add('hidden');
  }

  function saveProduct() {
    const id       = parseInt(document.getElementById('editProductId').value) || null;
    const name     = document.getElementById('pName').value.trim();
    const category = document.getElementById('pCategory').value;
    const price    = parseFloat(document.getElementById('pPrice').value);
    const stock    = parseInt(document.getElementById('pStock').value);

    // Validation
    if (!name)                    { showToast('Product name is required', 'error'); return; }
    if (!category)                { showToast('Select a category', 'error'); return; }
    if (isNaN(price) || price < 0){ showToast('Enter a valid price', 'error'); return; }
    if (isNaN(stock) || stock < 0){ showToast('Enter a valid stock', 'error'); return; }

    const product = { name, category, price, stock };

    if (id) {
      product.id = id;
      DB.updateProduct(product);
      showToast('Product updated');
    } else {
      DB.addProduct(product);
      showToast('Product added');
    }

    closeProductModal();
    renderProductsTable();
    buildCategoryTabs();
    renderMenu();
  }

  function deleteProduct(id) {
    if (!confirm('Delete this product?')) return;
    DB.deleteProduct(id);
    renderProductsTable();
    buildCategoryTabs();
    renderMenu();
    showToast('Product deleted', 'warn');
  }

  // ── Orders Table ──────────────────────────────────────────
  function renderOrdersTable() {
    const orders = DB.getOrders().slice().reverse(); // newest first
    const tbody  = document.getElementById('ordersBody');
    tbody.innerHTML = '';

    if (!orders.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="no-data">No orders yet</td></tr>';
      return;
    }

    orders.forEach(o => {
      const tr  = document.createElement('tr');
      const qty = o.items.reduce((s, i) => s + i.qty, 0);

      tr.innerHTML = `
        <td class="mono">#${o.txn}</td>
        <td>${escHtml(o.date)}</td>
        <td>${qty} item${qty !== 1 ? 's' : ''}</td>
        <td>${escHtml(o.payment.toUpperCase())}</td>
        <td class="mono">₱${o.total.toFixed(2)}</td>
        <td>
          <button class="tbl-btn edit" data-action="reprint" data-txn="${o.txn}">🖨 Reprint</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  function clearOrdersHistory() {
    if (!confirm('Clear all order history? This cannot be undone.')) return;
    DB.clearOrders();
    renderOrdersTable();
    showToast('Order history cleared', 'warn');
  }

  // ── Search ────────────────────────────────────────────────
  function filterMenuSearch(val) {
    currentSearch = val.trim();
    renderMenu();
  }

  // ── Helpers ───────────────────────────────────────────────
  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateTxnDisplay() {
    const seq = parseInt(localStorage.getItem('pos_txn_seq'), 10) || 1;
    document.getElementById('txnNumber').textContent = String(seq).padStart(4, '0');
  }

  // ── Event Setup ───────────────────────────────────────────
  function bindEvents() {

    // Category tab delegation
    document.getElementById('categoryTabs').addEventListener('click', e => {
      const btn = e.target.closest('.cat-tab');
      if (!btn) return;
      document.querySelectorAll('.cat-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentCategory = btn.dataset.cat;
      currentSearch   = '';
      document.getElementById('menuSearch').value = '';
      renderMenu();
    });

    // Menu grid delegation
    document.getElementById('menuGrid').addEventListener('click', e => {
      const card = e.target.closest('.menu-card');
      if (!card || card.classList.contains('out-of-stock')) return;
      addToCart(parseInt(card.dataset.productId));
    });

    // Cart quantity delegation
    document.getElementById('cartItems').addEventListener('click', e => {
      const btn = e.target.closest('.qty-btn');
      if (!btn) return;
      const id    = parseInt(btn.dataset.id);
      const delta = btn.dataset.action === 'inc' ? 1 : -1;
      changeQty(id, delta);
    });

    // Products table delegation
    document.getElementById('productsBody').addEventListener('click', e => {
      const btn = e.target.closest('.tbl-btn');
      if (!btn) return;
      const id = parseInt(btn.dataset.id);
      if (btn.dataset.action === 'edit-product') openProductModal(id);
      if (btn.dataset.action === 'del-product')  deleteProduct(id);
    });

    // Orders table delegation — reprint
    document.getElementById('ordersBody').addEventListener('click', e => {
      const btn = e.target.closest('.tbl-btn');
      if (!btn || btn.dataset.action !== 'reprint') return;
      const txn   = btn.dataset.txn;
      const order = DB.getOrders().find(o => o.txn === txn);
      if (order) PRINT.receipt(order);
    });

    // Keyboard: Enter on cash tendered
    document.getElementById('cashTendered').addEventListener('keydown', e => {
      if (e.key === 'Enter') confirmPayment();
      if (e.key === 'Escape') closePaymentModal();
    });

    // Keyboard: Escape closes modals
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        closePaymentModal();
        closeProductModal();
      }
    });

    // Keyboard: Search shortcut (/)
    document.addEventListener('keydown', e => {
      if (e.key === '/' && document.activeElement.tagName !== 'INPUT') {
        e.preventDefault();
        document.getElementById('menuSearch').focus();
      }
    });
  }

  // ── Init ──────────────────────────────────────────────────
  function init() {
    buildCategoryTabs();
    renderMenu();
    updateTxnDisplay();
    bindEvents();
  }

  // ── Public ────────────────────────────────────────────────
  return {
    init,
    renderMenu,
    renderProductsTable,
    renderOrdersTable,
    openProductModal,
    closeProductModal,
    saveProduct,
    clearOrdersHistory,
    handlePayment,
    handleVoid,
    confirmPayment,
    closePaymentModal,
    selectPayMode,
    applyDiscount,
    calcChange,
    filterMenuSearch,
    buildCategoryTabs,
  };

})();

// Expose global event handlers used in HTML attributes
function openProductModal(id)   { POS.openProductModal(id); }
function closeProductModal()    { POS.closeProductModal(); }
function saveProduct()          { POS.saveProduct(); }
function clearOrders()          { POS.clearOrdersHistory(); }
function handlePayment()        { POS.handlePayment(); }
function handleVoid()           { POS.handleVoid(); }
function confirmPayment()       { POS.confirmPayment(); }
function closePaymentModal()    { POS.closePaymentModal(); }
function selectPayMode(btn)     { POS.selectPayMode(btn); }
function applyDiscount()        { POS.applyDiscount(); }
function calcChange()           { POS.calcChange(); }
function filterMenuSearch(val)  { POS.filterMenuSearch(val); }

function isValidNumericKey(e) {
  return /[\d.]/.test(e.key) || e.key === 'Backspace';
}
