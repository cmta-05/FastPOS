/**
 * app.js — Application Entry Point
 * Handles view switching, clock, toast notifications,
 * and bootstraps all modules.
 * ============================================================
 */

// ── Toast ─────────────────────────────────────────────────
let _toastTimer = null;

function showToast(msg, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className   = `toast ${type}`;
  toast.classList.remove('hidden');

  if (_toastTimer) clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => toast.classList.add('hidden'), 2500);
}

// ── View Switching ────────────────────────────────────────
function switchView(viewId) {
  // Deactivate all nav buttons
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === viewId);
  });

  // Hide all views
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));

  // Show target view
  const target = document.getElementById(`view-${viewId}`);
  if (target) target.classList.add('active');

  // Lazy render view data
  if (viewId === 'products') POS.renderProductsTable();
  if (viewId === 'orders')   POS.renderOrdersTable();
  if (viewId === 'analytics') ANALYTICS.render();
}

// ── Clock ─────────────────────────────────────────────────
function updateClock() {
  const now = new Date();
  const h   = String(now.getHours()).padStart(2, '0');
  const m   = String(now.getMinutes()).padStart(2, '0');
  const s   = String(now.getSeconds()).padStart(2, '0');
  document.getElementById('clock').textContent = `${h}:${m}:${s}`;
}

// ── Boot ──────────────────────────────────────────────────
(function boot() {
  // Init database
  DB.init();

  // Init POS module
  POS.init();

  // Start clock
  updateClock();
  setInterval(updateClock, 1000);
})();
