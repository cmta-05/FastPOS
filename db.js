/**
 * db.js — LocalStorage Database Layer
 * All data operations are centralized here.
 * ============================================================
 */

const DB = (() => {

  // ── Keys ──────────────────────────────────────────────────
  const KEY_PRODUCTS = 'pos_products';
  const KEY_ORDERS   = 'pos_orders';
  const KEY_TXN_SEQ  = 'pos_txn_seq';

  // ── Seed data ─────────────────────────────────────────────
  const SEED_PRODUCTS = [
    { id: 1, name: 'Classic Burger',   category: 'BURGERS',  price: 89,  stock: 50 },
    { id: 2, name: 'Double Smash',     category: 'BURGERS',  price: 129, stock: 30 },
    { id: 3, name: 'BBQ Burger',       category: 'BURGERS',  price: 119, stock: 25 },
    { id: 4, name: 'Fried Chicken',    category: 'CHICKEN',  price: 99,  stock: 40 },
    { id: 5, name: 'Spicy Strips',     category: 'CHICKEN',  price: 79,  stock: 35 },
    { id: 6, name: 'Chicken Sandwich', category: 'CHICKEN',  price: 89,  stock: 20 },
    { id: 7, name: 'French Fries',     category: 'SIDES',    price: 45,  stock: 80 },
    { id: 8, name: 'Onion Rings',      category: 'SIDES',    price: 55,  stock: 45 },
    { id: 9, name: 'Coleslaw',         category: 'SIDES',    price: 35,  stock: 60 },
    { id:10, name: 'Coke',             category: 'DRINKS',   price: 35,  stock: 100},
    { id:11, name: 'Sprite',           category: 'DRINKS',   price: 35,  stock: 90 },
    { id:12, name: 'Iced Tea',         category: 'DRINKS',   price: 45,  stock: 70 },
    { id:13, name: 'Ice Cream',        category: 'DESSERTS', price: 39,  stock: 30 },
    { id:14, name: 'Apple Pie',        category: 'DESSERTS', price: 49,  stock: 25 },
  ];

  // ── Init ──────────────────────────────────────────────────
  function init() {
    if (!localStorage.getItem(KEY_PRODUCTS)) {
      localStorage.setItem(KEY_PRODUCTS, JSON.stringify(SEED_PRODUCTS));
    }
    if (!localStorage.getItem(KEY_ORDERS)) {
      localStorage.setItem(KEY_ORDERS, JSON.stringify([]));
    }
    if (!localStorage.getItem(KEY_TXN_SEQ)) {
      localStorage.setItem(KEY_TXN_SEQ, '1');
    }
  }

  // ── Products ──────────────────────────────────────────────
  function getProducts() {
    return JSON.parse(localStorage.getItem(KEY_PRODUCTS)) || [];
  }

  function saveProducts(products) {
    localStorage.setItem(KEY_PRODUCTS, JSON.stringify(products));
  }

  function addProduct(product) {
    const products = getProducts();
    const maxId = products.reduce((m, p) => Math.max(m, p.id), 0);
    product.id = maxId + 1;
    products.push(product);
    saveProducts(products);
    return product;
  }

  function updateProduct(updated) {
    const products = getProducts().map(p => p.id === updated.id ? updated : p);
    saveProducts(products);
  }

  function deleteProduct(id) {
    const products = getProducts().filter(p => p.id !== id);
    saveProducts(products);
  }

  function decrementStock(id, qty) {
    const products = getProducts().map(p => {
      if (p.id === id) {
        return { ...p, stock: Math.max(0, p.stock - qty) };
      }
      return p;
    });
    saveProducts(products);
  }

  // ── Orders ────────────────────────────────────────────────
  function getOrders() {
    return JSON.parse(localStorage.getItem(KEY_ORDERS)) || [];
  }

  function nextTxnNumber() {
    const seq = parseInt(localStorage.getItem(KEY_TXN_SEQ), 10) || 1;
    localStorage.setItem(KEY_TXN_SEQ, String(seq + 1));
    return String(seq).padStart(4, '0');
  }

  function saveOrder(order) {
    const orders = getOrders();
    orders.push(order);
    localStorage.setItem(KEY_ORDERS, JSON.stringify(orders));
  }

  function clearOrders() {
    localStorage.setItem(KEY_ORDERS, JSON.stringify([]));
  }

  // ── Public API ────────────────────────────────────────────
  return {
    init,
    getProducts, addProduct, updateProduct, deleteProduct, decrementStock,
    getOrders, saveOrder, clearOrders, nextTxnNumber,
  };

})();
