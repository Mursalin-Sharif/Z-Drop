/**
 * ============================================================
 *   Z-DROP MULTI-VENDOR MARKETPLACE
 *   4 separate apps on 4 separate ports
 * ============================================================
 */
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const path = require('path');

const { connectDB, sessionMiddleware } = require('./config/mongodb.session');

async function bootstrap() {
    // Connect DB once (shared by all 4 apps)
    await connectDB();

    // Create 4 separate Express apps
    const shopApp = express();
    const ownerApp = express();
    const adminApp = express();
    const sellerApp = express();
    const apiApp = express();

    // Shared middleware setup
    [shopApp, ownerApp, adminApp, sellerApp, apiApp].forEach(app => {
        // Allow all origins with credentials (works cross-port for local dev)
        app.use(cors({
            origin: (origin, cb) => cb(null, true),  // reflect origin
            credentials: true
        }));
        app.use(express.json({ limit: '10mb' }));
        app.use(express.urlencoded({ extended: true }));
        app.use(cookieParser());
        app.set('view engine', 'ejs');
        app.set('views', path.join(__dirname, 'views'));
    });

    // Serve uploaded images from all apps
    [shopApp, ownerApp, adminApp, sellerApp, apiApp].forEach(app => {
        app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
    });

    // Serve Vercel Speed Insights from node_modules
    [shopApp, ownerApp, adminApp, sellerApp, apiApp].forEach(app => {
        app.use('/@vercel/speed-insights', express.static(path.join(__dirname, 'node_modules/@vercel/speed-insights/dist')));
    });

    // ============================================================
    //  🛍️  SHOP (Customer Frontend) — PORT 3000
    // ============================================================
    shopApp.use(express.static(path.join(__dirname, 'public', 'shop')));
    shopApp.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'shop', 'index.html')));
    shopApp.get('/product/:id', (req, res) => res.sendFile(path.join(__dirname, 'public', 'shop', 'product.html')));
    shopApp.get('/cart', (req, res) => res.sendFile(path.join(__dirname, 'public', 'shop', 'cart.html')));
    shopApp.get('/checkout', (req, res) => res.sendFile(path.join(__dirname, 'public', 'shop', 'checkout.html')));
    shopApp.get('/profile', (req, res) => res.sendFile(path.join(__dirname, 'public', 'shop', 'profile.html')));
    shopApp.get('/orders', (req, res) => res.sendFile(path.join(__dirname, 'public', 'shop', 'orders.html')));

    shopApp.listen(process.env.PORT_SHOP || 3000, () => {
        console.log(`🛍️   SHOP    → http://localhost:${process.env.PORT_SHOP || 3000}`);
    });

    // ============================================================
    //  👑 OWNER PANEL — PORT 4000
    // ============================================================
    ownerApp.use(sessionMiddleware('owner'));
    ownerApp.use('/', require('./routes/ownerPanel'));
    ownerApp.listen(process.env.PORT_OWNER || 4000, () => {
        console.log(`👑  OWNER   → http://localhost:${process.env.PORT_OWNER || 4000}`);
    });

    // ============================================================
    //  🛡️  ADMIN PANEL — PORT 5000
    // ============================================================
    adminApp.use(sessionMiddleware('admin'));
    adminApp.use('/', require('./routes/adminPanel'));
    adminApp.listen(process.env.PORT_ADMIN || 5000, () => {
        console.log(`🛡️   ADMIN   → http://localhost:${process.env.PORT_ADMIN || 5000}`);
    });

    // ============================================================
    //  🏪 SELLER PANEL — PORT 6000
    // ============================================================
    sellerApp.use(sessionMiddleware('seller'));
    sellerApp.use('/', require('./routes/sellerPanel'));
    sellerApp.listen(process.env.PORT_SELLER || 6000, () => {
        console.log(`🏪  SELLER  → http://localhost:${process.env.PORT_SELLER || 6000}`);
    });

    // ============================================================
    //  🔌 API SERVER — PORT 7000 (used by all frontends)
    // ============================================================
    apiApp.use('/api', require('./routes/api'));
    apiApp.get('/', (req, res) => res.json({ name: 'Z-Drop API', version: '2.0', endpoints: '/api/*' }));
    apiApp.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date() }));
    apiApp.listen(process.env.PORT_API || 7000, () => {
        console.log(`🔌  API     → http://localhost:${process.env.PORT_API || 7000}/api`);
    });

    console.log('\n🎉 All 5 apps running independently!\n');
}

bootstrap().catch(err => {
    console.error('❌ Bootstrap failed:', err);
    process.exit(1);
});
