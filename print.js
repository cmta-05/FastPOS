/**
 * print.js — 58mm Thermal Receipt Printer Module
 * Optimized for 8H 58mm Bluetooth/USB POS Thermal Printer.
 * Uses a popup print window with thermal-optimized CSS.
 * ============================================================
 */

const PRINT = (() => {

  // 58mm paper ≈ 384px printable at 203dpi
  const STORE_NAME    = 'FAST FOOD POS';
  const STORE_ADDRESS = '123 Main Street, Your City';
  const STORE_TIN     = 'TIN: 000-000-000-000';
  const CASHIER       = 'Cashier 01';

  function receipt(order) {
    const itemRows = order.items.map(i => {
      const lineTotal = (i.qty * i.price).toFixed(2);
      return `
        <tr>
          <td class="item-name" colspan="2">${escHtml(i.name)}</td>
        </tr>
        <tr>
          <td class="item-detail">  ${i.qty} x ₱${i.price.toFixed(2)}</td>
          <td class="item-total">₱${lineTotal}</td>
        </tr>
      `;
    }).join('');

    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Receipt #${order.txn}</title>
<style>
  @page {
    margin: 0;
    size: 58mm auto;
  }

  * { box-sizing: border-box; margin: 0; padding: 0; }

  body {
    font-family: 'Courier New', Courier, monospace;
    font-size: 11px;
    width: 58mm;
    margin: 0 auto;
    padding: 4mm 3mm;
    background: #fff;
    color: #000;
    line-height: 1.4;
  }

  .center { text-align: center; }
  .right  { text-align: right; }
  .bold   { font-weight: bold; }
  .big    { font-size: 14px; font-weight: bold; }
  .small  { font-size: 9px; }

  .store-name {
    font-size: 16px;
    font-weight: bold;
    letter-spacing: 2px;
    text-align: center;
    margin-bottom: 2px;
  }

  .store-meta {
    font-size: 9px;
    text-align: center;
    margin-bottom: 6px;
    line-height: 1.6;
  }

  hr {
    border: none;
    border-top: 1px dashed #000;
    margin: 5px 0;
  }

  .txn-info {
    display: flex;
    justify-content: space-between;
    font-size: 10px;
    margin-bottom: 2px;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    margin: 4px 0;
  }

  td {
    font-size: 11px;
    vertical-align: top;
    padding: 1px 0;
  }

  .item-name {
    font-weight: bold;
    padding-top: 4px;
  }

  .item-detail {
    color: #333;
    width: 70%;
  }

  .item-total {
    text-align: right;
    white-space: nowrap;
  }

  .summary-row {
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    padding: 1px 0;
  }

  .total-row {
    font-size: 14px;
    font-weight: bold;
    padding-top: 3px;
  }

  .change-row {
    font-size: 12px;
    font-weight: bold;
    padding-top: 2px;
    display: flex;
    justify-content: space-between;
  }

  .footer {
    text-align: center;
    margin-top: 8px;
    font-size: 9px;
    line-height: 1.8;
  }

  .barcode-area {
    text-align: center;
    margin: 6px 0;
    font-size: 9px;
    letter-spacing: 3px;
  }

  @media print {
    body { padding: 2mm; }
    button { display: none; }
  }
</style>
</head>
<body>

  <div class="store-name">${STORE_NAME}</div>
  <div class="store-meta">
    ${STORE_ADDRESS}<br>
    ${STORE_TIN}<br>
    Cashier: ${CASHIER}
  </div>

  <hr>

  <div class="txn-info">
    <span>TXN #${order.txn}</span>
    <span>${order.date}</span>
  </div>
  <div class="txn-info">
    <span>Payment: ${order.payment.toUpperCase()}</span>
  </div>

  <hr>

  <table>
    ${itemRows}
  </table>

  <hr>

  <div class="summary-row">
    <span>Subtotal</span>
    <span>₱${order.subtotal.toFixed(2)}</span>
  </div>
  ${order.discount > 0 ? `
  <div class="summary-row">
    <span>Discount (${order.discountPct}%)</span>
    <span>-₱${order.discount.toFixed(2)}</span>
  </div>` : ''}
  <div class="summary-row">
    <span>Tax (8%)</span>
    <span>₱${order.tax.toFixed(2)}</span>
  </div>

  <hr>

  <div class="summary-row total-row">
    <span>TOTAL</span>
    <span>₱${order.total.toFixed(2)}</span>
  </div>

  ${order.payment === 'cash' ? `
  <div class="change-row">
    <span>Cash</span>
    <span>₱${order.tendered.toFixed(2)}</span>
  </div>
  <div class="change-row">
    <span>Change</span>
    <span>₱${order.change.toFixed(2)}</span>
  </div>` : ''}

  <hr>

  <div class="barcode-area">
    |||  ${order.txn}  |||
  </div>

  <div class="footer">
    Thank you for your order!<br>
    Please come again.<br>
    <br>
    <strong>VAT-INCLUSIVE</strong><br>
    This serves as your official receipt.
  </div>

  <br><br>

</body>
</html>`;

    const win = window.open('', '_blank', 'width=320,height=600,scrollbars=yes');
    if (!win) {
      alert('Pop-up blocked. Please allow popups and try again.');
      return;
    }

    win.document.open();
    win.document.write(html);
    win.document.close();

    // Auto-trigger print after fonts/styles load
    win.onload = () => {
      setTimeout(() => {
        win.print();
        // Don't auto-close — let user close after printing
      }, 300);
    };
  }

  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  return { receipt };

})();
