const jwt = require('jsonwebtoken');
const User = require('../models/User');

// ==================== JWT (API) ====================
exports.protect = async (req, res, next) => {
    try {
        let token;
        if (req.headers.authorization?.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        } else if (req.cookies?.token) {
            token = req.cookies.token;
        } else if (req.query?.token) {
            token = req.query.token;
        }
        if (!token) return res.status(401).json({ success: false, message: 'Please login first (no token found)' });

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id);
        if (!user || !user.isActive) return res.status(401).json({ success: false, message: 'Account not found or disabled' });
        req.user = user;
        next();
    } catch (err) {
        return res.status(401).json({ success: false, message: 'Invalid or expired token: ' + err.message });
    }
};

exports.allow = (...roles) => (req, res, next) => {
    if (req.user && roles.includes(req.user.role)) return next();
    return res.status(403).json({ success: false, message: `Requires role: ${roles.join(' or ')}. You are: ${req.user?.role}` });
};

// ==================== Panel Session (EJS panels) ====================
exports.panelSession = (allowedRoles) => async (req, res, next) => {
    const uid = req.session?.panelUserId;
    if (!uid) return res.redirect(req.baseUrl + '/login');
    const user = await User.findById(uid);
    if (!user || !user.isActive || !allowedRoles.includes(user.role)) {
        req.session.destroy(() => {});
        return res.redirect(req.baseUrl + '/login');
    }
    req.panelUser = user;
    res.locals.panelUser = user;
    // ⭐ Generate a JWT for this panel user so frontend can call API
    res.locals.panelToken = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1d' });
    next();
};

exports.generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '7d' });
};
