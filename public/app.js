const API = '/api';
const sessionKey = 'clay-coast-session';
const state = {
  user: null, accessToken: null, refreshToken: null, page: 'home',
  products: [], categories: [], cart: null, category: 'all', seller: 'all', search: '', authMode: 'login',
};
let pendingProductDraft = null;
const $ = (selector, root = document) => root.querySelector(selector);
const escapeHtml = (value = '') =>
  String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const money = (value = 0) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value) || 0);
const initials = (name = 'Store') => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('');
const isCustomer = () => state.user?.role === 'customer';
const modal = $('#modal');
const content = $('#content');

const api = async (path, options = {}, retried = false) => {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.accessToken) headers.Authorization = `Bearer ${state.accessToken}`;
  let response;
  try {
    response = await fetch(`${API}${path}`, { ...options, headers });
  } catch {
    throw new Error('Cannot reach the store server. Check that the backend is running.');
  }
  const body = await response.json().catch(() => ({}));
  if (response.status === 401 && state.refreshToken && !retried && path !== '/auth/refresh') {
    try {
      const refreshed = await api('/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken: state.refreshToken }) }, true);
      state.accessToken = refreshed.data.accessToken;
      state.refreshToken = refreshed.data.refreshToken;
      persistSession();
      return api(path, options, true);
    } catch {
      clearSession();
      render();
      throw new Error(body.message || 'Your session expired. Please sign in again.');
    }
  }
  if (!response.ok) {
    const error = new Error(body.message || `Request failed (${response.status})`);
    error.status = response.status;
    error.fields = body.errors || [];
    throw error;
  }
  return body;
};
const persistSession = () => sessionStorage.setItem(sessionKey, JSON.stringify({
  user: state.user, accessToken: state.accessToken, refreshToken: state.refreshToken,
}));
const clearSession = () => {
  state.user = state.accessToken = state.refreshToken = null;
  state.cart = null;
  state.authMode = 'login';
  $('.sidebar').classList.remove('open');
  sessionStorage.removeItem(sessionKey);
};
const toast = (message, error = false) => {
  const node = document.createElement('div');
  node.className = `toast${error ? ' error' : ''}`;
  node.textContent = message;
  $('#toast-region').append(node);
  setTimeout(() => node.remove(), 3700);
};
const fail = (error) => toast(error.message || 'Something went wrong', true);
const setLoading = () => { content.innerHTML = '<div class="loading">Preparing your store…</div>'; };
const fetchProducts = async (query = '') => {
  const params = new URLSearchParams({ limit: '100', sort: 'newest' });
  if (query) params.set('search', query);
  const result = await api(`/products?${params}`);
  state.products = result.data;
  return result.data;
};
const fetchCategories = async () => {
  const result = await api('/categories');
  state.categories = result.data;
  return result.data;
};
const navItems = () => !state.user ? []
  : isCustomer()
    ? [['home', '⌂', 'Discover'], ['orders', '▤', 'My orders'], ['cart', '♧', 'My bag']]
    : [['overview', '⌂', 'Overview'], ['products', '▦', 'Products'], ['inventory', '▤', 'Inventory'], ['orders', '▱', 'Orders'], ['reports', '▥', 'Reports']];
const pageName = () => ({
  home: 'Discover', overview: 'Overview', products: 'Products', inventory: 'Inventory',
  orders: isCustomer() ? 'My orders' : 'Orders', reports: 'Reports', cart: 'My bag',
})[state.page] || 'Discover';
const updateShell = () => {
  $('#nav-label').textContent = !state.user ? 'ACCOUNT' : isCustomer() ? 'YOUR EXPERIENCE' : 'WORKSPACE';
  $('#navigation').innerHTML = navItems().map(([id, icon, label]) => `
    <button class="nav-item ${state.page === id ? 'active' : ''}" type="button" data-page="${id}">
      <span class="nav-icon">${icon}</span><span>${label}</span>
      ${id === 'cart' && state.cart?.items?.length ? `<span class="nav-badge">${state.cart.items.reduce((sum, item) => sum + item.quantity, 0)}</span>` : ''}
    </button>`).join('');
  $('#breadcrumb').innerHTML = `${!state.user || isCustomer() ? 'Store' : 'Workspace'} <span>/</span> ${escapeHtml(state.user ? pageName() : 'Sign in')}`;
  $('#cart-shortcut').hidden = !isCustomer();
  $('#cart-count').textContent = state.cart?.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;
  $('#user-button').innerHTML = state.user ? `
    <span class="avatar">${escapeHtml(initials(state.user.name))}</span>
    <span class="user-copy"><strong>${escapeHtml(state.user.name)}</strong><small>${escapeHtml(state.user.role)}</small></span><span class="user-arrow">↗</span>` : '';
  $('#top-user').textContent = state.user ? initials(state.user.name) : '';
  $('.top-search').hidden = !isCustomer();
  $('#global-search').value = state.search;
};
const safeImageUrl = (value) => {
  if (!value) return '';
  try {
    const url = new URL(value, location.origin);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
};
const productVisual = (product, index) => {
  const image = safeImageUrl(product.imageUrl);
  return `<div class="product-visual tone-${index % 4 + 1}">
    ${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(product.name)}" loading="lazy">` : `<span class="product-shape">${escapeHtml((product.name || 'C').charAt(0).toUpperCase())}</span>`}
    <span class="product-category">${escapeHtml(product.category?.name || 'Everyday')}</span></div>`;
};
const productCard = (product, index) => `
  <article class="product-card">${productVisual(product, index)}<div class="product-info">
    <h3>${escapeHtml(product.name)}</h3><p class="product-desc">${escapeHtml(product.description || 'Thoughtfully chosen for everyday living.')}</p>
    ${product.seller?._id && product.seller?.storeName ? `<button class="seller-link" type="button" data-seller="${escapeHtml(product.seller._id)}">From ${escapeHtml(product.seller.storeName)} <span>→</span></button>` : ''}
    <div class="product-foot"><span class="price">${money(product.price)}</span>
      <button class="add-button" type="button" data-add="${escapeHtml(product._id)}" aria-label="Add ${escapeHtml(product.name)} to bag" ${product.stock < 1 ? 'disabled' : ''}>+</button></div>
    <div class="stock-note">${product.stock > 0 ? (product.stock < 6 ? `Only ${product.stock} left` : 'Ready to ship') : 'Out of stock'}</div>
  </div></article>`;

const renderAuth = () => {
  updateShell();
  const register = state.authMode === 'register';
  content.innerHTML = `<div class="auth-screen"><section class="auth-card">
    <span class="eyebrow">WELCOME TO CLAY & COAST</span>
    <h1>${register ? 'Make yourself at home.' : 'Good to have you back.'}</h1>
    <p class="subtle">${register ? 'Create your account to discover considered everyday goods.' : 'Sign in to browse the store or manage your workspace.'}</p>
    <div class="auth-tabs"><button type="button" class="auth-tab ${!register ? 'active' : ''}" data-auth-mode="login">Sign in</button><button type="button" class="auth-tab ${register ? 'active' : ''}" data-auth-mode="register">Create account</button></div>
    <form id="auth-form"><div class="form-grid">
      ${register ? `<div class="field full"><label for="auth-name">Full name</label><input class="input" id="auth-name" name="name" required autocomplete="name"></div>` : ''}
      <div class="field full"><label for="auth-email">Email address</label><input class="input" id="auth-email" name="email" type="email" required autocomplete="email"></div>
      <div class="field full"><label for="auth-password">Password</label><div class="password-field"><input class="input" id="auth-password" name="password" type="password" required minlength="8" autocomplete="${register ? 'new-password' : 'current-password'}"><button class="password-toggle" type="button" data-password-toggle aria-label="Show password" aria-pressed="false">Show</button></div></div>
      ${register ? `<div class="field full"><label for="auth-role">Account type</label><select class="select" id="auth-role" name="role"><option value="customer">Customer</option><option value="seller">Seller</option></select></div>
      <div class="field full" id="store-name-field" hidden><label for="store-name">Store name</label><input class="input" id="store-name" name="storeName"></div>` : ''}
    </div><div class="form-error" id="auth-error"></div>
    <button class="button auth-submit" type="submit">${register ? 'Create account' : 'Sign in'} <span>→</span></button></form>
    <p class="auth-note">Your account is securely connected to the store database. Payments are simulated in this demo.</p>
  </section></div>`;
};

const renderShop = async () => {
  setLoading();
  try {
    const [products, categories, cart] = await Promise.all([fetchProducts(state.search), fetchCategories(), api('/cart')]);
    state.cart = cart.data;
    updateShell();
    const visible = products.filter((p) =>
      (state.category === 'all' || p.category?._id === state.category)
      && (state.seller === 'all' || p.seller?._id === state.seller)
    );
    const sellers = [...new Map(products.filter((p) => p.seller?._id && p.seller?.storeName)
      .map((p) => [p.seller._id, p.seller])).values()];
    content.innerHTML = `<section class="hero"><div class="hero-content">
      <span class="eyebrow">A LITTLE MORE INTENTIONAL</span><h1>Find your everyday, <em>well made.</em></h1>
      <p>Thoughtful pieces for the little rituals that make a house feel like home.</p>
      <button class="button" type="button" data-scroll-products>Explore the collection <span>→</span></button>
    </div></section>
    <div class="section-heading" id="collection"><div><span class="eyebrow">THE COLLECTION</span><h2>Considered essentials</h2><p>Good things, made to be part of your everyday.</p></div><span class="subtle">${visible.length} ${visible.length === 1 ? 'piece' : 'pieces'}</span></div>
    <div class="category-pills"><button class="pill ${state.category === 'all' ? 'active' : ''}" data-category="all">Everything</button>
      ${categories.map((category) => `<button class="pill ${state.category === category._id ? 'active' : ''}" data-category="${escapeHtml(category._id)}">${escapeHtml(category.name)}</button>`).join('')}</div>
    ${sellers.length ? `<div class="store-pills" aria-label="Shop by seller"><span>Shop by store</span><button class="pill ${state.seller === 'all' ? 'active' : ''}" data-seller="all">All stores</button>
      ${sellers.map((seller) => `<button class="pill ${state.seller === seller._id ? 'active' : ''}" data-seller="${escapeHtml(seller._id)}">${escapeHtml(seller.storeName)}</button>`).join('')}</div>` : ''}
    <div class="product-grid" style="margin-top:17px">${visible.length ? visible.map(productCard).join('') : `<div class="empty-state" style="grid-column:1/-1">${state.search || state.category !== 'all' || state.seller !== 'all' ? 'No pieces found. Try another search or category.' : 'The storefront is waiting for its first products. Products added to the catalog will appear here.'}</div>`}</div>
    <div class="section-heading"><div><span class="eyebrow">A NOTE FROM US</span><h2>Made for the long run</h2></div></div>
    <p class="subtle">Every piece in the collection is selected for thoughtful design, reliable quality, and the joy of everyday use.</p>`;
  } catch (error) { renderError(error); }
};

const renderCart = async () => {
  setLoading();
  try {
    const result = await api('/cart');
    state.cart = result.data;
    updateShell();
    const cart = state.cart;
    content.innerHTML = `<div class="section-heading" style="margin-top:0"><div><span class="eyebrow">YOUR BAG</span><h1>A few good things.</h1><p class="subtle">Your bag is ready when you are.</p></div><button class="button secondary" type="button" data-page="home">Continue shopping</button></div>
    ${cart.issues?.length ? `<div class="empty-state" style="margin-bottom:14px">${cart.issues.map((issue) => escapeHtml(issue.message)).join('<br>')}</div>` : ''}
    ${!cart.items.length ? '<div class="empty-state">Your bag is waiting for something lovely.</div>' : `
    <div class="cart-layout"><section class="panel">${cart.items.map((item) => `<div class="cart-item">
      <div class="cart-thumb">${escapeHtml(item.name.charAt(0))}</div><div class="cart-item-copy"><strong>${escapeHtml(item.name)}</strong><small>${money(item.unitPrice)} each · ${escapeHtml(item.category || 'Everyday')}</small></div>
      <div class="quantity-control"><button type="button" data-quantity="${escapeHtml(item.productId)}" data-delta="-1" aria-label="Decrease quantity">−</button><span>${item.quantity}</span><button type="button" data-quantity="${escapeHtml(item.productId)}" data-delta="1" aria-label="Increase quantity">+</button></div>
      <strong>${money(item.lineTotal)}</strong><button class="text-button" type="button" data-remove="${escapeHtml(item.productId)}" aria-label="Remove item">×</button></div>`).join('')}</section>
    <aside class="panel"><div class="panel-head"><h3>Order summary</h3></div><div class="summary-box">
      <div class="summary-row"><span>Subtotal</span><strong>${money(cart.subtotal)}</strong></div><div class="summary-row"><span>Delivery</span><strong>${cart.shippingFee ? money(cart.shippingFee) : 'Complimentary'}</strong></div>
      <div class="summary-row total"><span>Total</span><span>${money(cart.total)}</span></div>
      <p class="subtle">${cart.subtotal < 500 ? `Add ${money(500 - cart.subtotal)} for complimentary delivery.` : 'Complimentary delivery included.'}</p>
      <form class="address-form" id="checkout-form"><span class="eyebrow">DELIVERY DETAILS</span>
        <input class="input" name="fullName" placeholder="Full name" required value="${escapeHtml(state.user.name || '')}">
        <input class="input" name="phone" placeholder="Phone number" required value="${escapeHtml(state.user.phone || '')}">
        <input class="input" name="line1" placeholder="Address line" required><input class="input" name="city" placeholder="City" required>
        <div class="form-grid"><input class="input" name="state" placeholder="State" required><input class="input" name="postalCode" placeholder="Postal code" required></div>
        <button class="button" type="submit">Place order <span>→</span></button><small class="field-hint">Checkout uses the project's simulated payment flow.</small>
      </form></div></aside></div>`}`;
  } catch (error) { renderError(error); }
};

const statCard = (label, value, note, icon) => `<article class="stat-card"><div class="stat-top"><span>${label}</span><span class="stat-icon">${icon}</span></div><strong class="stat-value">${value}</strong><small class="stat-note">${note}</small></article>`;
const renderOverview = async () => {
  setLoading();
  try {
    const [products, inventory, sales, best] = await Promise.all([
      fetchProducts(), api('/inventory?limit=100'), api('/reports/sales'), api('/reports/best-sellers?limit=5'),
    ]);
    const low = inventory.data.filter((p) => p.stock <= p.lowStockThreshold).length;
    const sold = best.data.reduce((sum, p) => sum + p.unitsSold, 0);
    const days = sales.data.days.slice(-7);
    const maxRevenue = Math.max(...days.map((day) => day.revenue), 1);
    updateShell();
    content.innerHTML = `<div class="heading-row"><div><span class="eyebrow">YOUR BUSINESS AT A GLANCE</span><h1>Welcome${state.user.name ? `, ${escapeHtml(state.user.name.split(' ')[0])}` : ''}.</h1><p class="subtle">Here's what's happening with your store today.</p></div><button class="button" type="button" data-page="products">Manage products <span>→</span></button></div>
      <section class="stats-grid">${statCard('Total products', products.length, 'Across your catalog', '▦')}${statCard('Units in stock', inventory.data.reduce((n, p) => n + p.stock, 0), 'Available to sell', '▤')}${statCard('Low stock alerts', low, low ? 'Products need attention' : 'Stock levels look healthy', '⌁')}${statCard('Revenue to date', money(sales.data.totalRevenue), `${sold} top-product units sold`, '↗')}</section>
      <div class="cart-layout">      <section class="panel"><div class="panel-head"><div><h2>Revenue over time</h2><p>Daily sales, excluding cancelled orders</p></div><span class="badge">Last ${days.length || 0} ${days.length === 1 ? 'day' : 'days'}</span></div>
      ${days.length ? `<div class="chart-bars">${days.map((day) => `<div class="chart-col" title="${money(day.revenue)}"><span class="chart-bar" style="height:${Math.max(4, day.revenue / maxRevenue * 100)}%"></span><small>${escapeHtml(day.date.slice(5))}</small></div>`).join('')}</div>` : '<div class="empty-state" style="margin:18px">Sales will appear here after your first order.</div>'}
      </section><section class="panel"><div class="panel-head"><div><h2>Best sellers</h2><p>By units sold</p></div></div>
      ${best.data.length ? `<div>${best.data.map((product, i) => `<div class="cart-item"><span class="badge">0${i + 1}</span><div class="cart-item-copy"><strong>${escapeHtml(product.name)}</strong><small>${product.unitsSold} ${product.unitsSold === 1 ? 'unit' : 'units'}</small></div><strong>${money(product.revenue)}</strong></div>`).join('')}</div>` : '<div class="empty-state" style="margin:18px">Your best sellers will show up here.</div>'}
      </section></div>`;
  } catch (error) { renderError(error); }
};

const renderProducts = async () => {
  setLoading();
  try {
    const [products, categories, sellers] = await Promise.all([
      fetchProducts(), fetchCategories(), state.user.role === 'admin' ? api('/users?role=seller&limit=100') : Promise.resolve({ data: [] }),
    ]);
    state.sellers = sellers.data;
    updateShell();
    content.innerHTML = `<div class="heading-row"><div><span class="eyebrow">YOUR CATALOG</span><h1>Products</h1><p class="subtle">Thoughtful goods, all in one place.</p></div>
      <div class="toolbar">${state.user.role === 'admin' ? '<button class="button secondary" type="button" data-open-category>＋ Category</button>' : ''}<button class="button" type="button" data-product-create>＋ Add product</button></div></div>
      <section class="panel" style="margin-top:23px"><div class="panel-head"><div><h2>Product catalog</h2><p>${products.length} ${products.length === 1 ? 'item' : 'items'} in your collection</p></div><span class="badge">${state.user.role === 'admin' ? 'All stores' : 'Your store'}</span></div>
      ${products.length ? `<div class="table-wrap"><table><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      ${products.map((p) => `<tr><td><strong>${escapeHtml(p.name)}</strong><br><span class="field-hint">${escapeHtml(p.sku || 'No SKU')}</span></td><td>${escapeHtml(p.category?.name || '—')}</td><td>${money(p.price)}</td><td>${p.stock}</td><td><span class="badge ${p.isActive ? '' : 'danger'}">${p.isActive ? 'Active' : 'Hidden'}</span></td>
      <td><div class="table-actions"><button class="text-button" type="button" data-product-edit="${escapeHtml(p._id)}">Edit</button><button class="text-button" type="button" data-product-toggle="${escapeHtml(p._id)}" data-active="${p.isActive}">${p.isActive ? 'Hide' : 'Show'}</button></div></td></tr>`).join('')}
      </tbody></table></div>` : '<div class="empty-state" style="margin:16px">No products yet. Add the first piece to your collection.</div>'}</section>`;
  } catch (error) { renderError(error); }
};

const renderInventory = async () => {
  setLoading();
  try {
    const [inventory, alerts] = await Promise.all([api('/inventory?limit=100'), api('/inventory/low-stock')]);
    updateShell();
    content.innerHTML = `<div class="heading-row"><div><span class="eyebrow">STOCK, AT A GLANCE</span><h1>Inventory</h1><p class="subtle">Keep your shelves in good shape.</p></div>
      <button class="button secondary" type="button" data-inventory-filter="true">Show low stock (${alerts.data.length})</button></div>
      ${alerts.data.length ? `<div class="empty-state" style="margin:18px 0;padding:14px;border-color:#e8cdbb;background:#fbf2ea;color:#8e593e;text-align:left">Heads up: ${alerts.data.map((p) => `${escapeHtml(p.name)} (${p.stock} left)`).join(' · ')}</div>` : ''}
      <section class="panel" style="margin-top:20px"><div class="panel-head"><div><h2>Stock levels</h2><p>Adjustments are recorded in your inventory log.</p></div><span class="badge">${inventory.data.length} ${inventory.data.length === 1 ? 'product' : 'products'}</span></div>
      ${inventory.data.length ? `<div class="table-wrap"><table><thead><tr><th>Product</th><th>SKU</th><th>Available</th><th>Level</th><th>Adjustment</th></tr></thead><tbody>
      ${inventory.data.map((p) => { const low = p.stock <= p.lowStockThreshold; return `<tr data-stock-row="${low}"><td><strong>${escapeHtml(p.name)}</strong>${p.isActive ? '' : '<br><span class="field-hint">Hidden from store</span>'}</td><td>${escapeHtml(p.sku || '—')}</td><td><span class="badge ${low ? 'warning' : ''}">${p.stock} units</span></td><td><div class="inventory-meter ${low ? 'low' : ''}"><span style="width:${Math.min(100, p.stock / Math.max(p.lowStockThreshold * 3, 1) * 100)}%"></span></div><small class="field-hint">Alert at ${p.lowStockThreshold}</small></td><td><button class="button secondary small" type="button" data-stock-adjust="${escapeHtml(p._id)}" data-stock-name="${escapeHtml(p.name)}">Adjust stock</button></td></tr>`; }).join('')}
      </tbody></table></div>` : '<div class="empty-state" style="margin:16px">Your inventory is empty. Add a product to get started.</div>'}</section>`;
  } catch (error) { renderError(error); }
};

const statusChoices = (status) => ({
  placed: ['confirmed', 'cancelled'], confirmed: ['packed', 'cancelled'], packed: ['shipped'], shipped: ['delivered'],
})[status] || [];
const renderOrders = async () => {
  setLoading();
  try {
    const result = await api('/orders?limit=100');
    updateShell();
    const orders = result.data;
    content.innerHTML = `<div class="heading-row"><div><span class="eyebrow">${isCustomer() ? 'THE LITTLE DETAILS' : 'FULFILLMENT'}</span><h1>${isCustomer() ? 'My orders' : 'Orders'}</h1><p class="subtle">${isCustomer() ? 'A look back at the good things you chose.' : 'Keep every order moving along.'}</p></div></div>
      <section class="panel" style="margin-top:22px"><div class="panel-head"><div><h2>Order history</h2><p>${orders.length} ${orders.length === 1 ? 'order' : 'orders'}</p></div></div>
      ${orders.length ? orders.map((order) => {
        const nextStatuses = isCustomer() ? [] : statusChoices(order.status);
        const canCancel = ['placed', 'confirmed'].includes(order.status);
        return `<div class="order-card"><div><strong>${escapeHtml(order.orderNumber)}</strong><small>${new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</small></div>
        <div class="order-items">${order.items.map((item) => `${escapeHtml(item.name)} × ${item.quantity}`).join('<br>')}</div>
        <div><span class="badge ${order.status === 'cancelled' ? 'danger' : order.status === 'placed' ? 'warning' : ''}">${escapeHtml(order.status)}</span><div style="margin-top:7px"><strong>${money(order.total)}</strong></div>
        ${isCustomer() && canCancel ? `<button class="text-button" style="margin-top:7px" type="button" data-cancel-order="${escapeHtml(order._id)}">Cancel order</button>` : ''}
        ${nextStatuses.length ? `<select class="select compact" style="margin-top:7px" data-order-status="${escapeHtml(order._id)}"><option value="">Update status</option>${nextStatuses.map((status) => `<option value="${status}">${status}</option>`).join('')}</select>` : ''}</div></div>`;
      }).join('') : '<div class="empty-state" style="margin:16px">No orders just yet. When there is one, you will find it here.</div>'}</section>`;
  } catch (error) { renderError(error); }
};

const renderReports = async () => {
  setLoading();
  try {
    const requests = [api('/reports/sales'), api('/reports/best-sellers?limit=10'), api('/reports/inventory')];
    if (state.user.role === 'admin') requests.push(api('/reports/order-status'));
    const [sales, best, inventory, statuses] = await Promise.all(requests);
    updateShell();
    content.innerHTML = `<div class="heading-row"><div><span class="eyebrow">THE BIGGER PICTURE</span><h1>Reports</h1><p class="subtle">A clear view of how your store is doing.</p></div></div>
      <section class="stats-grid">${statCard('Revenue', money(sales.data.totalRevenue), 'Excluding cancelled orders', '↗')}${statCard('Products sold', best.data.reduce((sum, p) => sum + p.unitsSold, 0), 'Across top-selling products', '▦')}${statCard('Units in stock', inventory.data.reduce((sum, p) => sum + p.unitsInStock, 0), 'Current available inventory', '▤')}${statCard('Low stock', inventory.data.reduce((sum, p) => sum + p.lowStockCount, 0), 'Across all categories', '⌁')}</section>
      <div class="cart-layout"><section class="panel"><div class="panel-head"><div><h2>Top products</h2><p>By units sold</p></div></div>
      ${best.data.length ? `<div class="table-wrap"><table><thead><tr><th>Product</th><th>Units</th><th>Revenue</th></tr></thead><tbody>${best.data.map((p) => `<tr><td><strong>${escapeHtml(p.name)}</strong></td><td>${p.unitsSold}</td><td>${money(p.revenue)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty-state" style="margin:16px">No sales data yet.</div>'}
      </section><section class="panel"><div class="panel-head"><div><h2>Inventory by category</h2><p>Stock and estimated value</p></div></div>
      ${inventory.data.length ? inventory.data.map((item) => `<div class="cart-item"><div class="cart-item-copy"><strong>${escapeHtml(item.category)}</strong><small>${item.productCount} ${item.productCount === 1 ? 'product' : 'products'} · ${item.unitsInStock} ${item.unitsInStock === 1 ? 'unit' : 'units'} · ${item.lowStockCount} low</small></div><strong>${money(item.stockValue)}</strong></div>`).join('') : '<div class="empty-state" style="margin:16px">No inventory data yet.</div>'}
      </section></div>${statuses ? `<section class="panel" style="margin-top:20px"><div class="panel-head"><div><h2>Orders by status</h2><p>All store orders</p></div></div><div class="table-wrap"><table><thead><tr><th>Status</th><th>Orders</th><th>Value</th></tr></thead><tbody>${statuses.data.map((s) => `<tr><td><span class="badge">${escapeHtml(s.status)}</span></td><td>${s.orders}</td><td>${money(s.value)}</td></tr>`).join('')}</tbody></table></div></section>` : ''}`;
  } catch (error) { renderError(error); }
};

const renderError = (error) => {
  updateShell();
  content.innerHTML = `<div class="empty-state"><strong>We couldn’t load this view.</strong><p style="margin:8px 0">${escapeHtml(error.message)}</p><button class="button secondary small" type="button" data-retry>Try again</button></div>`;
};
const render = async () => {
  updateShell();
  if (!state.user) return renderAuth();
  const pages = { home: renderShop, cart: renderCart, overview: renderOverview, products: renderProducts, inventory: renderInventory, orders: renderOrders, reports: renderReports };
  const allowed = isCustomer() ? ['home', 'cart', 'orders'] : ['overview', 'products', 'inventory', 'orders', 'reports'];
  if (!allowed.includes(state.page)) state.page = isCustomer() ? 'home' : 'overview';
  await (pages[state.page] || renderShop)();
};

const openModal = (title, subtitle, body) => {
  modal.innerHTML = `<div class="modal-head"><div><h2>${title}</h2><p>${subtitle}</p></div><button class="modal-close" type="button" data-modal-close aria-label="Close">×</button></div><div class="modal-body">${body}</div>`;
  modal.showModal();
};
const productForm = async (product = null, draft = {}) => {
  try {
    const categories = await fetchCategories();
    const sellers = state.user.role === 'admin' ? (state.sellers || (await api('/users?role=seller&limit=100')).data) : [];
    const values = product || draft;
    openModal(product ? 'Edit product' : 'Add a product', 'A few details to make this piece yours.', `
      <form id="product-form" data-id="${escapeHtml(product?._id || '')}"><div class="form-grid">
        <div class="field full"><label>Product name</label><input class="input" name="name" required maxlength="150" value="${escapeHtml(values.name || '')}"></div>
        <div class="field full"><label>Description</label><textarea class="textarea" name="description" maxlength="2000">${escapeHtml(values.description || '')}</textarea></div>
        <div class="field"><label>Price (INR)</label><input class="input" name="price" type="number" min="0.01" step="0.01" required value="${escapeHtml(values.price ?? '')}"></div>
        <div class="field"><label>Category</label><select class="select" name="category" required ${categories.length ? '' : 'disabled'}><option value="">Choose category</option>${categories.map((c) => `<option value="${escapeHtml(c._id)}" ${String(values.category?._id || values.category || '') === c._id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('')}</select>
          ${state.user.role === 'admin' ? `<button class="text-button" type="button" data-create-category>${categories.length ? '＋ Add category' : '＋ Create the first category'}</button>` : categories.length ? '' : '<small class="field-hint">No categories are available. Ask an admin to create one.</small>'}</div>
        ${product ? '' : `<div class="field"><label>Initial stock</label><input class="input" name="stock" type="number" min="0" step="1" required value="${escapeHtml(values.stock ?? 0)}"></div>`}
        <div class="field"><label>SKU</label><input class="input" name="sku" value="${escapeHtml(values.sku || '')}"></div>
        <div class="field"><label>Low stock alert at</label><input class="input" name="lowStockThreshold" type="number" min="0" step="1" value="${escapeHtml(values.lowStockThreshold ?? 5)}"></div>
        <div class="field full"><label>Image URL <span class="field-hint">(optional)</span></label><input class="input" name="imageUrl" type="url" value="${escapeHtml(values.imageUrl || '')}"></div>
        ${state.user.role === 'admin' && !product ? `<div class="field full"><label>Seller</label><select class="select" name="sellerId" required><option value="">Choose seller</option>${sellers.map((s) => `<option value="${escapeHtml(s._id)}" ${values.sellerId === s._id ? 'selected' : ''}>${escapeHtml(s.storeName || s.name)}</option>`).join('')}</select></div>` : ''}
      </div><div class="form-error" id="product-error"></div><div class="modal-actions"><button class="button secondary" type="button" data-modal-close>Cancel</button><button class="button" type="submit" ${categories.length ? '' : 'disabled'}>${product ? 'Save changes' : 'Create product'}</button></div></form>`);
  } catch (error) { fail(error); }
};
const categoryForm = (returnToProduct = false) => openModal('Add a category', 'Give a collection a name that feels right.', `
  <form id="category-form" data-return-product="${returnToProduct}"><div class="field"><label>Category name</label><input class="input" name="name" required maxlength="60" placeholder="e.g. Home & Kitchen"></div>
  <div class="form-error" id="category-error"></div><div class="modal-actions"><button class="button secondary" type="button" data-modal-close>Cancel</button><button class="button" type="submit">Add category</button></div></form>`);
const stockForm = (id, name) => openModal('Adjust stock', `Update available units for ${escapeHtml(name)}.`, `
  <form id="stock-form" data-id="${escapeHtml(id)}"><div class="field"><label>Adjustment</label><input class="input" name="change" type="number" step="1" required placeholder="e.g. 12 to add, -2 to remove"><small class="field-hint">Use a positive number to add units, or negative to remove them.</small></div>
  <div class="form-error" id="stock-error"></div><div class="modal-actions"><button class="button secondary" type="button" data-modal-close>Cancel</button><button class="button" type="submit">Save adjustment</button></div></form>`);
const showFormError = (id, error) => {
  const node = $(`#${id}`);
  if (node) {
    node.textContent = error.fields?.map((field) => field.message).join(' · ') || error.message;
    node.classList.add('visible');
  }
};
const login = async (form) => {
  const data = Object.fromEntries(new FormData(form).entries());
  const result = await api(state.authMode === 'register' ? '/auth/register' : '/auth/login', { method: 'POST', body: JSON.stringify(data) });
  state.user = result.data.user;
  state.accessToken = result.data.accessToken;
  state.refreshToken = result.data.refreshToken;
  state.page = isCustomer() ? 'home' : 'overview';
  persistSession();
  await render();
  toast(`Welcome${state.user.name ? `, ${state.user.name.split(' ')[0]}` : ''}.`);
};
const addToCart = async (productId) => {
  state.cart = (await api('/cart/items', { method: 'POST', body: JSON.stringify({ productId, quantity: 1 }) })).data;
  updateShell();
  toast('Added to your bag.');
};
const submitCheckout = async (form) => {
  const deliveryAddress = Object.fromEntries(new FormData(form).entries());
  const result = await api('/orders', { method: 'POST', body: JSON.stringify({ deliveryAddress }) });
  state.cart = { items: [] };
  toast(`Order ${result.data.orderNumber} placed. Thank you!`);
  state.page = 'orders';
  await render();
};
const showAccountMenu = () => openModal('Your account', 'A little corner of your store.', `
  <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px"><span class="avatar">${escapeHtml(initials(state.user.name))}</span><div><strong>${escapeHtml(state.user.name)}</strong><div class="field-hint" style="margin-top:4px">${escapeHtml(state.user.email)} · ${escapeHtml(state.user.role)}</div></div></div>
  <button class="button secondary" id="sign-out" type="button">Sign out</button>`);

document.addEventListener('click', async (event) => {
  const target = event.target.closest('button');
  if (!target) return;
  try {
    if (target.hasAttribute('data-password-toggle')) {
      const passwordInput = $('#auth-password');
      const showing = passwordInput.type === 'text';
      passwordInput.type = showing ? 'password' : 'text';
      target.textContent = showing ? 'Show' : 'Hide';
      target.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
      target.setAttribute('aria-pressed', String(!showing));
      passwordInput.focus();
      return;
    }
    if (target.dataset.page) {
      state.page = target.dataset.page;
      $('.sidebar').classList.remove('open');
      return render();
    }
    if (target.dataset.authMode) { state.authMode = target.dataset.authMode; return renderAuth(); }
    if (target.dataset.add) return await addToCart(target.dataset.add);
    if (target.dataset.category) { state.category = target.dataset.category; return renderShop(); }
    if (target.dataset.seller) { state.seller = target.dataset.seller; return renderShop(); }
    if (target.hasAttribute('data-scroll-products')) return $('#collection')?.scrollIntoView({ behavior: 'smooth' });
    if (target.hasAttribute('data-product-create')) return productForm();
    if (target.hasAttribute('data-open-category')) return categoryForm();
    if (target.hasAttribute('data-create-category')) {
      pendingProductDraft = Object.fromEntries(new FormData($('#product-form')).entries());
      modal.close();
      return categoryForm(true);
    }
    if (target.dataset.productEdit) return productForm((await api(`/products/${target.dataset.productEdit}`)).data);
    if (target.dataset.productToggle) {
      const active = target.dataset.active === 'true';
      await api(`/products/${target.dataset.productToggle}`, { method: 'PATCH', body: JSON.stringify({ isActive: !active }) });
      toast(active ? 'Product hidden from the store.' : 'Product is visible in the store.');
      return renderProducts();
    }
    if (target.dataset.stockAdjust) return stockForm(target.dataset.stockAdjust, target.dataset.stockName || 'this product');
    if (target.dataset.cancelOrder) {
      if (!confirm('Cancel this order? The items will be returned to stock.')) return;
      await api(`/orders/${target.dataset.cancelOrder}/cancel`, { method: 'POST' });
      toast('Order cancelled.');
      return renderOrders();
    }
    if (target.dataset.remove) {
      state.cart = (await api(`/cart/items/${target.dataset.remove}`, { method: 'DELETE' })).data;
      return renderCart();
    }
    if (target.dataset.quantity) {
      const item = state.cart.items.find((entry) => entry.productId === target.dataset.quantity);
      const quantity = item.quantity + Number(target.dataset.delta);
      state.cart = quantity < 1
        ? (await api(`/cart/items/${target.dataset.quantity}`, { method: 'DELETE' })).data
        : (await api(`/cart/items/${target.dataset.quantity}`, { method: 'PATCH', body: JSON.stringify({ quantity }) })).data;
      return renderCart();
    }
    if (target.hasAttribute('data-modal-close')) return modal.close();
    if (target.id === 'cart-shortcut') { state.page = 'cart'; return render(); }
    if (target.id === 'user-button' || target.id === 'top-user') return showAccountMenu();
    if (target.id === 'mobile-menu') return $('.sidebar').classList.toggle('open');
    if (target.hasAttribute('data-retry')) return render();
    if (target.dataset.inventoryFilter) {
      const showLow = target.dataset.inventoryFilter === 'true';
      target.dataset.inventoryFilter = String(!showLow);
      target.textContent = showLow ? 'Show all stock' : 'Show low stock';
      document.querySelectorAll('[data-stock-row]').forEach((row) => { row.hidden = showLow && row.dataset.stockRow !== 'true'; });
    }
  } catch (error) { fail(error); }
});

document.addEventListener('submit', async (event) => {
  const form = event.target;
  event.preventDefault();
  try {
    if (form.id === 'auth-form') {
      const role = $('#auth-role');
      if (role?.value === 'seller' && !$('#store-name').value.trim()) return showFormError('auth-error', new Error('Please enter your store name.'));
      return await login(form).catch((error) => showFormError('auth-error', error));
    }
    if (form.id === 'product-form') {
      const values = Object.fromEntries(new FormData(form).entries());
      for (const key of ['price', 'stock', 'lowStockThreshold']) if (values[key] !== undefined && values[key] !== '') values[key] = Number(values[key]);
      if (!values.sku) delete values.sku;
      const id = form.dataset.id;
      await api(`/products${id ? `/${id}` : ''}`, { method: id ? 'PATCH' : 'POST', body: JSON.stringify(values) });
      modal.close();
      toast(id ? 'Product updated.' : 'Product added to your catalog.');
      return renderProducts();
    }
    if (form.id === 'category-form') {
      const category = await api('/categories', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form).entries())) });
      modal.close();
      toast('Category created.');
      if (form.dataset.returnProduct === 'true') {
        const draft = pendingProductDraft || {};
        draft.category = category.data._id;
        pendingProductDraft = null;
        return productForm(null, draft);
      }
      return renderProducts();
    }
    if (form.id === 'stock-form') {
      const change = Number(new FormData(form).get('change'));
      if (!Number.isInteger(change) || change === 0) return showFormError('stock-error', new Error('Enter a non-zero whole number.'));
      await api(`/inventory/products/${form.dataset.id}`, { method: 'PATCH', body: JSON.stringify({ change }) });
      modal.close();
      toast('Stock adjustment recorded.');
      return renderInventory();
    }
    if (form.id === 'checkout-form') return await submitCheckout(form).catch(fail);
  } catch (error) {
    const errorId = form.id === 'product-form' ? 'product-error' : form.id === 'category-form' ? 'category-error' : 'stock-error';
    showFormError(errorId, error);
  }
});

document.addEventListener('change', async (event) => {
  const target = event.target;
  if (target.id === 'auth-role') {
    $('#store-name-field').hidden = target.value !== 'seller';
    $('#store-name').required = target.value === 'seller';
  }
  if (target.dataset.orderStatus && target.value) {
    try {
      await api(`/orders/${target.dataset.orderStatus}/status`, { method: 'PATCH', body: JSON.stringify({ status: target.value }) });
      toast(`Order marked ${target.value}.`);
      await renderOrders();
    } catch (error) { fail(error); await renderOrders(); }
  }
});
let searchTimer;
$('#global-search').addEventListener('input', (event) => {
  clearTimeout(searchTimer);
  state.search = event.target.value.trim();
  searchTimer = setTimeout(() => {
    if (isCustomer() && state.page === 'home') {
      renderShop().then(() => {
        const search = $('#global-search');
        search.focus();
        search.setSelectionRange(search.value.length, search.value.length);
      });
    }
  }, 280);
});
$('#global-search').addEventListener('keydown', (event) => {
  if (event.key === 'Enter') { clearTimeout(searchTimer); state.search = event.target.value.trim(); state.page = 'home'; renderShop(); }
});
modal.addEventListener('click', (event) => { if (event.target === modal) modal.close(); });
document.addEventListener('click', async (event) => {
  if (event.target.id !== 'sign-out') return;
  try {
    await api('/auth/logout', { method: 'POST' });
  } catch {
    toast('Signed out on this device, but the server could not revoke the refresh token.', true);
  }
  modal.close();
  clearSession();
  state.page = 'home';
  render();
});
const start = async () => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(sessionKey) || 'null');
    if (saved?.user && saved?.accessToken) Object.assign(state, saved);
  } catch { sessionStorage.removeItem(sessionKey); }
  if (state.user) {
    try {
      state.user = (await api('/users/me')).data;
      persistSession();
    } catch (error) { if (error.status !== 401) fail(error); }
  }
  render();
};
start();
