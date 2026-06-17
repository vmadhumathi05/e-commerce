// script.js - Core logic for the premium online store demo
// Uses localStorage for persistence (user, cart, orders)

// ---------- Utility Functions ----------
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('theme', theme);
}
function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  setTheme(current === 'dark' ? 'light' : 'dark');
}

function loadTheme() {
  const saved = localStorage.getItem('theme') || 'dark';
  setTheme(saved);
}

// ---------- State Management ----------
const State = {
  user: JSON.parse(localStorage.getItem('user')) || null,
  cart: JSON.parse(localStorage.getItem('cart')) || [], // [{id, qty}]
  orders: JSON.parse(localStorage.getItem('orders')) || [], // [{id, items, total, date}]
  products: []
};

function saveState() {
  localStorage.setItem('user', JSON.stringify(State.user));
  localStorage.setItem('cart', JSON.stringify(State.cart));
  localStorage.setItem('orders', JSON.stringify(State.orders));
}

// ---------- Data Loading ----------
async function fetchProducts() {
  try {
    const res = await fetch('data/products.json');
    const data = await res.json();
    State.products = data.products;
    renderCatalog();
  } catch (e) {
    console.error('Failed to load products', e);
    $('#app').innerHTML = '<p>Unable to load product catalog.</p>';
  }
}

// ---------- Rendering ----------
function renderCatalog() {
  const grid = document.createElement('div');
  grid.id = 'product-grid';
  State.products.forEach(p => {
    const card = document.createElement('div');
    card.className = 'product-card';
    card.innerHTML = `
      <img src="${p.image}" alt="${p.name}" loading="lazy" />
      <div class="product-info">
        <h3>${p.name}</h3>
        <div class="price">$${p.price.toFixed(2)}</div>
        <button data-id="${p.id}">Add to Cart</button>
      </div>`;
    grid.appendChild(card);
  });
  $('#app').innerHTML = '';
  $('#app').appendChild(grid);
  // attach add‑to‑cart handlers
  $$('#product-grid button').forEach(btn => {
    btn.addEventListener('click', () => addToCart(parseInt(btn.dataset.id)));
  });
}

function renderCart() {
  const cartItems = State.cart.map(ci => {
    const prod = State.products.find(p => p.id === ci.id);
    return { ...prod, qty: ci.qty };
  });
  let html = `<h2>Shopping Cart</h2>`;
  if (cartItems.length === 0) {
    html += '<p>Your cart is empty.</p>';
  } else {
    html += `<ul class="cart-list">`;
    let total = 0;
    cartItems.forEach(item => {
      const lineTotal = item.price * item.qty;
      total += lineTotal;
      html += `<li>
        <img src="${item.image}" alt="${item.name}" width="60" />
        <span>${item.name}</span>
        <input type="number" min="1" value="${item.qty}" data-id="${item.id}" class="qty-input" />
        <span>$${lineTotal.toFixed(2)}</span>
        <button data-id="${item.id}" class="remove-btn">✖</button>
      </li>`;
    });
    html += `</ul>`;
    html += `<p class="total">Total: <strong>$${total.toFixed(2)}</strong></p>`;
    html += `<button id="checkout-btn">Proceed to Checkout</button>`;
  }
  $('#app').innerHTML = html;
  // bind quantity changes
  $$('.qty-input').forEach(inp => {
    inp.addEventListener('change', (e) => {
      const id = parseInt(e.target.dataset.id);
      const qty = Math.max(1, parseInt(e.target.value));
      updateCartItem(id, qty);
    });
  });
  // bind removal
  $$('.remove-btn').forEach(btn => {
    btn.addEventListener('click', () => removeFromCart(parseInt(btn.dataset.id)));
  });
  const checkoutBtn = $('#checkout-btn');
  if (checkoutBtn) checkoutBtn.addEventListener('click', renderCheckout);
}

function renderCheckout() {
  const cartItems = State.cart.map(ci => {
    const prod = State.products.find(p => p.id === ci.id);
    return { ...prod, qty: ci.qty };
  });
  let total = 0;
  cartItems.forEach(i => total += i.price * i.qty);
  const html = `
    <h2>Checkout</h2>
    <form id="checkout-form">
      <label>Name<br/><input type="text" name="name" required /></label><br/>
      <label>Address<br/><textarea name="address" required></textarea></label><br/>
      <p>Total: <strong>$${total.toFixed(2)}</strong></p>
      <button type="submit">Place Order</button>
    </form>`;
  $('#app').innerHTML = html;
  $('#checkout-form').addEventListener('submit', (e) => {
    e.preventDefault();
    createOrder(cartItems, total);
  });
}

function renderOrders() {
  if (!State.user) {
    $('#app').innerHTML = '<p>Please login to view your orders.</p>';
    return;
  }
  const userOrders = State.orders.filter(o => o.userEmail === State.user.email);
  let html = `<h2>My Orders</h2>`;
  if (userOrders.length === 0) {
    html += '<p>No orders yet.</p>';
  } else {
    userOrders.forEach(o => {
      html += `<div class="order-card">
        <p><strong>Order #${o.id}</strong> – ${new Date(o.date).toLocaleString()}</p>
        <ul>`;
      o.items.forEach(item => {
        html += `<li>${item.name} × ${item.qty} – $${(item.price * item.qty).toFixed(2)}</li>`;
      });
      html += `</ul><p>Total: $${o.total.toFixed(2)}</p></div>`;
    });
  }
  $('#app').innerHTML = html;
}

// ---------- Cart Operations ----------
function addToCart(productId) {
  const existing = State.cart.find(c => c.id === productId);
  if (existing) existing.qty++;
  else State.cart.push({ id: productId, qty: 1 });
  saveState();
  updateCartBadge();
}
function updateCartItem(productId, qty) {
  const item = State.cart.find(c => c.id === productId);
  if (item) item.qty = qty;
  saveState();
  renderCart();
  updateCartBadge();
}
function removeFromCart(productId) {
  State.cart = State.cart.filter(c => c.id !== productId);
  saveState();
  renderCart();
  updateCartBadge();
}
function updateCartBadge() {
  const count = State.cart.reduce((sum, c) => sum + c.qty, 0);
  $('#cart-count').textContent = count;
}

// ---------- Auth ----------
function openLoginModal() {
  $('#login-modal').classList.remove('hidden');
}
function closeLoginModal() {
  $('#login-modal').classList.add('hidden');
}
function login(email, pass) {
  // mock auth – any non‑empty credentials accepted
  State.user = { email, name: email.split('@')[0] };
  saveState();
  updateHeaderAuth();
  closeLoginModal();
}
function logout() {
  State.user = null;
  saveState();
  updateHeaderAuth();
}
function updateHeaderAuth() {
  const loginLink = $('#nav-login');
  if (State.user) {
    loginLink.textContent = `Logout (${State.user.name})`;
    loginLink.onclick = (e) => { e.preventDefault(); logout(); };
  } else {
    loginLink.textContent = 'Login';
    loginLink.onclick = (e) => { e.preventDefault(); openLoginModal(); };
  }
}

// ---------- Order ----------
function createOrder(items, total) {
  const orderId = Date.now();
  const order = {
    id: orderId,
    userEmail: State.user.email,
    items: items.map(i => ({ id: i.id, name: i.name, qty: i.qty, price: i.price })),
    total,
    date: new Date().toISOString()
  };
  State.orders.push(order);
  // clear cart
  State.cart = [];
  saveState();
  updateCartBadge();
  // show confirmation
  $('#app').innerHTML = `<h2>Thank you!</h2><p>Your order #${orderId} has been placed.</p><button id="view-orders">View My Orders</button>`;
  $('#view-orders').addEventListener('click', renderOrders);
}

// ---------- Navigation ----------
function setActiveNav(id) {
  $$('.nav-links a').forEach(a => a.classList.remove('active'));
  const link = $(`#${id}`);
  if (link) link.classList.add('active');
}

function initNav() {
  $('#nav-home').addEventListener('click', (e) => { e.preventDefault(); setActiveNav('nav-home'); renderCatalog(); });
  $('#nav-cart').addEventListener('click', (e) => { e.preventDefault(); setActiveNav('nav-cart'); renderCart(); });
  $('#nav-login').addEventListener('click', (e) => { e.preventDefault(); /* will be overridden by updateHeaderAuth */ });
  // Additional link for orders (visible after login)
  const ordersLink = document.createElement('a');
  ordersLink.href = '#';
  ordersLink.id = 'nav-orders';
  ordersLink.textContent = 'Orders';
  ordersLink.addEventListener('click', (e) => { e.preventDefault(); setActiveNav('nav-orders'); renderOrders(); });
  // Insert after cart link
  $('#nav-cart').after(ordersLink);
}

// ---------- Modal Events ----------
function initModal() {
  $('#login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const email = $('#login-email').value.trim();
    const pass = $('#login-pass').value.trim();
    if (email && pass) login(email, pass);
  });
  $('.close-modal').addEventListener('click', closeLoginModal);
  // close when clicking outside content
  $('#login-modal').addEventListener('click', (e) => {
    if (e.target === $('#login-modal')) closeLoginModal();
  });
}

// ---------- Init ----------
function initApp() {
  loadTheme();
  $('#theme-toggle').addEventListener('click', toggleTheme);
  updateHeaderAuth();
  initNav();
  initModal();
  fetchProducts();
  updateCartBadge();
}

document.addEventListener('DOMContentLoaded', initApp);
