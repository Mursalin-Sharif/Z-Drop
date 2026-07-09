const router = require('express').Router();
const User = require('../models/User');
const SellerApp = require('../models/SellerApplication');
const Category = require('../models/Category');
const { panelSession } = require('../middleware/auth');

router.get('/login', (req, res) => {
    if (req.session?.panelUserId) return res.redirect('/');
    res.render('shared/login', { error: null, panel: 'admin', color: '#f57224', title: 'Admin', apiBase: process.env.BASE_URL_API });
});

router.post('/login', async (req, res) => {
    const user = await User.findOne({ email: req.body.email?.toLowerCase() }).select('+password');
    if (!user || !['admin', 'owner'].includes(user.role))
        return res.render('shared/login', { error: 'Not an admin account', panel: 'admin', color: '#f57224', title: 'Admin', apiBase: process.env.BASE_URL_API });
    if (!(await user.matchPassword(req.body.password)))
        return res.render('shared/login', { error: 'Wrong password', panel: 'admin', color: '#f57224', title: 'Admin', apiBase: process.env.BASE_URL_API });
    req.session.panelUserId = user._id;
    user.lastLogin = new Date();
    await user.save();
    res.redirect('/');
});

router.get('/logout', (req, res) => req.session.destroy(() => res.redirect('/login')));

router.use(panelSession(['admin', 'owner']));

// Admin dashboard — NO orders, NO products, only users + sellers + applications
router.get('/', async (req, res) => {
    const [totalUsers, totalSellers, pendingApps, recentApps] = await Promise.all([
        User.countDocuments({ role: 'user' }),
        User.countDocuments({ role: 'seller' }),
        SellerApp.countDocuments({ status: 'pending' }),
        SellerApp.find({ status: 'pending' }).populate('user', 'name email').sort({ createdAt: -1 }).limit(6)
    ]);
    res.render('admin/dashboard', { stats: { totalUsers, totalSellers, pendingSellerApplications: pendingApps, recentApplications: recentApps } });
});

router.get('/users', async (req, res) => {
    const users = await User.find({ role: { $in: ['user', 'seller'] } }).sort({ createdAt: -1 });
    res.render('admin/users', { users });
});

router.get('/sellers', async (req, res) => {
    const sellers = await User.find({ role: 'seller' }).sort({ createdAt: -1 });
    res.render('admin/sellers', { sellers });
});

router.get('/applications', async (req, res) => {
    const apps = await SellerApp.find().populate('user', 'name email phone').sort({ createdAt: -1 });
    res.render('admin/applications', { apps });
});

router.get('/categories', async (req, res) => {
    const categories = await Category.find().sort({ order: 1 });
    res.render('admin/categories', { categories });
});

module.exports = router;
