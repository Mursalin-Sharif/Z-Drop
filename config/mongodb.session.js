/**
 * ============================================================
 *   MONGODB SESSION FILE
 * ============================================================
 * এই file-এই সব MongoDB related কাজ centralized.
 * - Database connection
 * - Session store (for panel logins)
 * - Health check
 * ============================================================
 */
const mongoose = require('mongoose');
const MongoStore = require('connect-mongo');

let isConnected = false;

/**
 * Connect to MongoDB Atlas / Local
 */
async function connectDB() {
    if (isConnected) return mongoose.connection;
    try {
        const conn = await mongoose.connect(process.env.MONGO_URI, {
            serverSelectionTimeoutMS: 15000,
            socketTimeoutMS: 45000,
        });
        isConnected = true;
        console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
        console.log(`   Database: ${conn.connection.name}`);
        return conn.connection;
    } catch (error) {
        console.error(`❌ MongoDB Connection Error: ${error.message}`);
        console.error(`   Please check your MONGO_URI in .env file`);
        process.exit(1);
    }
}

/**
 * Create a shared session store backed by MongoDB.
 * All 4 panels share the same store but use different cookie names,
 * so each panel has its own independent session.
 */
function createSessionStore() {
    return MongoStore.create({
        mongoUrl: process.env.MONGO_URI,
        collectionName: 'sessions',
        ttl: 24 * 60 * 60,  // 1 day
        autoRemove: 'native',
    });
}

/**
 * Session middleware factory — each panel gets its own cookie name
 * so they don't interfere with each other.
 */
function sessionMiddleware(panelName) {
    const session = require('express-session');
    return session({
        name: `zdrop_${panelName}_sid`,     // ⭐ unique cookie per panel
        secret: process.env.SESSION_SECRET || 'zdrop-fallback-secret',
        resave: false,
        saveUninitialized: false,
        store: createSessionStore(),
        cookie: {
            maxAge: 24 * 60 * 60 * 1000,
            httpOnly: true,
            sameSite: 'lax',
        }
    });
}

async function healthCheck() {
    return {
        connected: isConnected,
        state: mongoose.connection.readyState,
        host: mongoose.connection.host,
        db: mongoose.connection.name,
    };
}

module.exports = { connectDB, createSessionStore, sessionMiddleware, healthCheck, mongoose };
