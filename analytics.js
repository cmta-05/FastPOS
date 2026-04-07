/**
 * analytics.js — Sales Analytics & Predictive Demand
 * Uses linear regression (least squares) on historical sales
 * data to forecast next-period demand per product.
 * ============================================================
 */

const ANALYTICS = (() => {

  // ── Aggregate sales by product ────────────────────────────
  function getSalesByProduct() {
    const orders = DB.getOrders();
    const map    = {};

    orders.forEach(order => {
      order.items.forEach(item => {
        if (!map[item.id]) {
          map[item.id] = { id: item.id, name: item.name, totalQty: 0, totalRevenue: 0, sessions: [] };
        }
        map[item.id].totalQty     += item.qty;
        map[item.id].totalRevenue += item.qty * item.price;
      });
    });

    return Object.values(map);
  }

  // ── Aggregate sales by category ───────────────────────────
  function getSalesByCategory() {
    const orders = DB.getOrders();
    const map    = {};

    orders.forEach(order => {
      order.items.forEach(item => {
        const cat = DB.getProducts().find(p => p.id === item.id)?.category || 'OTHER';
        if (!map[cat]) map[cat] = { category: cat, revenue: 0, qty: 0 };
        map[cat].revenue += item.qty * item.price;
        map[cat].qty     += item.qty;
      });
    });

    return Object.values(map).sort((a, b) => b.revenue - a.revenue);
  }

  // ── Today's stats ─────────────────────────────────────────
  function getTodayStats() {
    const today  = new Date().toLocaleDateString('en-PH');
    const orders = DB.getOrders().filter(o => o.date.startsWith(today));
    const revenue = orders.reduce((s, o) => s + o.total, 0);
    const txns    = orders.length;
    const aov     = txns ? revenue / txns : 0;

    const salesByProduct = getSalesByProduct();
    const top = salesByProduct.sort((a, b) => b.totalQty - a.totalQty)[0];

    return { revenue, txns, aov, top: top?.name || '—' };
  }

  // ── Linear regression helper ──────────────────────────────
  // Given array of y values (index = time period), returns slope & intercept
  function linearRegression(ys) {
    const n  = ys.length;
    if (n < 2) return { slope: 0, intercept: ys[0] || 0 };

    const xs  = ys.map((_, i) => i);
    const xm  = xs.reduce((s, x) => s + x, 0) / n;
    const ym  = ys.reduce((s, y) => s + y, 0) / n;
    const num = xs.reduce((s, x, i) => s + (x - xm) * (ys[i] - ym), 0);
    const den = xs.reduce((s, x) => s + (x - xm) ** 2, 0);
    const slope     = den ? num / den : 0;
    const intercept = ym - slope * xm;
    return { slope, intercept };
  }

  // ── Predictive Demand Forecast ────────────────────────────
  // Groups orders by day, computes per-product daily sales series,
  // then projects the next day using linear regression.
  function buildForecast() {
    const orders   = DB.getOrders();
    if (!orders.length) return [];

    // Get sorted unique dates
    const dateSet  = [...new Set(orders.map(o => new Date(o.timestamp).toLocaleDateString('en-PH')))].sort();
    const products = DB.getProducts();

    // Build per-product timeseries { productId → [qty per day] }
    const timeseries = {};

    products.forEach(p => { timeseries[p.id] = Array(dateSet.length).fill(0); });

    orders.forEach(order => {
      const day = new Date(order.timestamp).toLocaleDateString('en-PH');
      const di  = dateSet.indexOf(day);
      if (di === -1) return;
      order.items.forEach(item => {
        if (timeseries[item.id]) timeseries[item.id][di] += item.qty;
      });
    });

    // Run regression for each product
    const results = [];

    products.forEach(p => {
      const ys = timeseries[p.id];
      if (!ys || ys.every(v => v === 0)) return; // skip unsold products

      const { slope, intercept } = linearRegression(ys);
      const nextPeriod = ys.length; // next index
      const predicted  = Math.max(0, Math.round(intercept + slope * nextPeriod));
      const avgSales   = ys.reduce((s, v) => s + v, 0) / ys.length;

      results.push({
        id:        p.id,
        name:      p.name,
        category:  p.category,
        totalSold: ys.reduce((s, v) => s + v, 0),
        avgPerDay: avgSales.toFixed(1),
        slope:     slope,
        predicted,
      });
    });

    return results.sort((a, b) => b.totalSold - a.totalSold);
  }

  // ── Render Summary Stats ───────────────────────────────────
  function renderStats() {
    const { revenue, txns, aov, top } = getTodayStats();
    document.getElementById('statRevenue').textContent = `₱${revenue.toFixed(2)}`;
    document.getElementById('statTxns').textContent    = txns;
    document.getElementById('statAOV').textContent     = `₱${aov.toFixed(2)}`;
    document.getElementById('statTop').textContent     = top;
  }

  // ── Render Category Bar Chart ──────────────────────────────
  function renderCategoryChart() {
    const data = getSalesByCategory();
    const el   = document.getElementById('categoryChart');
    el.innerHTML = '';

    if (!data.length) { el.innerHTML = '<div class="no-data">No sales data yet</div>'; return; }

    const max = Math.max(...data.map(d => d.revenue));

    data.forEach(d => {
      const pct = max ? (d.revenue / max * 100) : 0;
      el.innerHTML += `
        <div class="bar-row">
          <div class="bar-label" title="${d.category}">${d.category}</div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
          <div class="bar-value">₱${d.revenue.toFixed(0)}</div>
        </div>
      `;
    });
  }

  // ── Render Top Products Chart ──────────────────────────────
  function renderTopProductsChart() {
    const data = getSalesByProduct().sort((a, b) => b.totalQty - a.totalQty).slice(0, 8);
    const el   = document.getElementById('topProductsChart');
    el.innerHTML = '';

    if (!data.length) { el.innerHTML = '<div class="no-data">No sales data yet</div>'; return; }

    const max = Math.max(...data.map(d => d.totalQty));

    data.forEach((d, i) => {
      const pct   = max ? (d.totalQty / max * 100) : 0;
      const color = i === 0 ? 'var(--accent)' : i === 1 ? '#00c4a0' : 'var(--text-sec)';
      el.innerHTML += `
        <div class="bar-row">
          <div class="bar-label" title="${d.name}">${d.name}</div>
          <div class="bar-track">
            <div class="bar-fill" style="width:${pct}%;background:${color}"></div>
          </div>
          <div class="bar-value">${d.totalQty} sold</div>
        </div>
      `;
    });
  }

  // ── Render Forecast Table ─────────────────────────────────
  function renderForecastTable() {
    const forecast = buildForecast();
    const el       = document.getElementById('forecastTable');

    if (!forecast.length) {
      el.innerHTML = '<div class="no-data">Complete some sales transactions to see predictions</div>';
      return;
    }

    let html = `
      <table class="forecast-tbl">
        <thead>
          <tr>
            <th>PRODUCT</th>
            <th>CATEGORY</th>
            <th>TOTAL SOLD</th>
            <th>AVG / DAY</th>
            <th>TREND</th>
            <th>NEXT DAY FORECAST</th>
          </tr>
        </thead>
        <tbody>
    `;

    forecast.forEach(f => {
      let trendLabel, trendClass;
      if (f.slope > 0.1)       { trendLabel = '↑ Rising';  trendClass = 'trend-up'; }
      else if (f.slope < -0.1) { trendLabel = '↓ Falling'; trendClass = 'trend-down'; }
      else                     { trendLabel = '→ Stable';  trendClass = 'trend-flat'; }

      html += `
        <tr>
          <td>${escHtml(f.name)}</td>
          <td>${escHtml(f.category)}</td>
          <td class="mono">${f.totalSold}</td>
          <td class="mono">${f.avgPerDay}</td>
          <td class="${trendClass}">${trendLabel}</td>
          <td class="mono trend-up">${f.predicted} units</td>
        </tr>
      `;
    });

    html += '</tbody></table>';
    el.innerHTML = html;
  }

  // ── Public Render ─────────────────────────────────────────
  function render() {
    renderStats();
    renderCategoryChart();
    renderTopProductsChart();
    renderForecastTable();
  }

  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  return { render };

})();
