/**
 * Z-Drop Shop — shared frontend JS
 */
const API = window.API_BASE || 'http://localhost:7000';

// ============ Auth helpers ============
function getToken() { return localStorage.getItem('zdrop_token'); }
function getUser() { try { return JSON.parse(localStorage.getItem('zdrop_user')); } catch { return null; } }
function saveAuth(token, user) {
    localStorage.setItem('zdrop_token', token);
    localStorage.setItem('zdrop_user', JSON.stringify(user));
}
function clearAuth() {
    localStorage.removeItem('zdrop_token');
    localStorage.removeItem('zdrop_user');
}

// ============ Scroll restore ============
const scrollRestoreKey = 'zdrop-scroll:' + location.pathname + location.search;
window.addEventListener('beforeunload', () => {
    sessionStorage.setItem(scrollRestoreKey, String(window.scrollY || 0));
});
window.addEventListener('load', () => {
    const stored = sessionStorage.getItem(scrollRestoreKey);
    if (stored !== null) {
        setTimeout(() => window.scrollTo(0, Number(stored) || 0), 0);
        sessionStorage.removeItem(scrollRestoreKey);
    }
});

// ============ API call helper ============
async function api(path, opts = {}) {
    const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
    const token = getToken();
    if (token) headers['Authorization'] = 'Bearer ' + token;
    const res = await fetch(API + path, { ...opts, credentials: 'include', headers });
    return res.json();
}

// ============ Update header UI ============
function updateHeader() {
    const user = getUser();
    const topRight = document.querySelector('.top-right');
    if (!topRight) return;
    if (user) {
        topRight.innerHTML = `
            <a href="/orders">🔔 My Orders</a>
            <a href="http://localhost:6000/apply" target="_blank">🏪 Become Seller</a>
            <a href="/profile">👋 ${user.name}</a>
            <a href="#" onclick="doLogout()">Logout</a>
        `;
    } else {
        topRight.innerHTML = `
            <a href="#" onclick="openAuthModal('login')">Login</a>
            <a href="#" onclick="openAuthModal('signup')">Signup</a>
        `;
    }
}
function doLogout() {
    clearAuth();
    api('/api/auth/logout', { method: 'POST' });
    location.href = '/';
}

// ============ Cart ============
async function updateCartBadge() {
    const badge = document.querySelector('.cart-count');
    if (!badge) return;
    if (!getToken()) { badge.textContent = '0'; return; }
    const r = await api('/api/cart');
    if (r.success) {
        const total = r.cart.items.reduce((s, i) => s + i.quantity, 0);
        badge.textContent = total;
    }
}

async function addToCart(productId, quantity = 1) {
    if (!getToken()) {
        alert('Please login first to add to cart');
        openAuthModal('login');
        return;
    }
    const r = await api('/api/cart', { method: 'POST', body: JSON.stringify({ productId, quantity }) });
    if (r.success) {
        updateCartBadge();
        showToast('✅ Added to cart!');
    } else {
        alert('❌ ' + r.message);
    }
}

// ============ Toast ============
function showToast(msg) {
    const t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;top:80px;right:20px;background:#2ecc71;color:#fff;padding:14px 22px;border-radius:8px;font-weight:600;box-shadow:0 8px 20px rgba(0,0,0,0.15);z-index:9999;animation:slideIn 0.3s;';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2500);
}

// ============ Auth modal ============
function openAuthModal(tab = 'login') {
    const modal = document.getElementById('authModal');
    if (!modal) return;
    modal.classList.add('show');
    switchTab(tab);
}
function closeAuthModal() {
    document.getElementById('authModal')?.classList.remove('show');
}
function switchTab(type) {
    document.querySelectorAll('.tab-btn').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
    if (type === 'login') {
        document.querySelectorAll('.tab-btn')[0].classList.add('active');
        document.getElementById('loginForm').classList.add('active');
    } else {
        document.querySelectorAll('.tab-btn')[1].classList.add('active');
        document.getElementById('signupForm').classList.add('active');
    }
}

function setupAuthForms() {
    document.getElementById('loginForm')?.addEventListener('submit', async e => {
        e.preventDefault();
        const err = document.getElementById('loginError');
        err.style.display = 'none';
        const inputs = e.target.querySelectorAll('input');
        const r = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: inputs[0].value, password: inputs[1].value }) });
        if (r.success) {
            saveAuth(r.token, r.user);
            closeAuthModal();
            showToast(r.message);
            updateHeader();
            updateCartBadge();
        } else {
            err.textContent = '❌ ' + r.message;
            err.style.display = 'block';
        }
    });

    document.getElementById('signupForm')?.addEventListener('submit', async e => {
        e.preventDefault();
        const err = document.getElementById('signupError');
        err.style.display = 'none';
        const inputs = e.target.querySelectorAll('input');
        const body = {
            name: inputs[0].value,
            email: inputs[1].value,
            phone: inputs[2].value,
            password: inputs[3].value,
            confirmPassword: inputs[4].value
        };
        const r = await api('/api/auth/register', { method: 'POST', body: JSON.stringify(body) });
        if (r.success) {
            saveAuth(r.token, r.user);
            closeAuthModal();
            showToast(r.message);
            updateHeader();
            updateCartBadge();
        } else {
            err.textContent = '❌ ' + r.message;
            err.style.display = 'block';
        }
    });

    // Modal close
    document.getElementById('closeAuthBtn')?.addEventListener('click', closeAuthModal);
    document.getElementById('authModal')?.addEventListener('click', e => {
        if (e.target.id === 'authModal') closeAuthModal();
    });
}

// ============ Cart button ============
function setupCartButton() {
    document.querySelector('.cart-btn')?.addEventListener('click', e => {
        e.preventDefault();
        location.href = '/cart';
    });
}

// Init on every page
document.addEventListener('DOMContentLoaded', () => {
    updateHeader();
    updateCartBadge();
    setupAuthForms();
    setupCartButton();
});
