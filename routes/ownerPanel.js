const router = require('express').Router();
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const SellerApp = require('../models/SellerApplication');
const { panelSession } = require('../middleware/auth');
const { getConfig } = require('../payment/sslcommerz');

router.get('/login', (req, res) => {
    if (req.session?.panelUserId) return res.redirect('/');
    res.render('shared/login', { error: null, panel: 'owner', color: '#8e44ad', title: 'Owner', apiBase: process.env.BASE_URL_API });
});

router.post('/login', async (req, res) => {
    const user = await User.findOne({ email: req.body.email?.toLowerCase() }).select('+password');
    if (!user || user.role !== 'owner') return res.render('shared/login', { error: 'Not an owner account', panel: 'owner', color: '#8e44ad', title: 'Owner', apiBase: process.env.BASE_URL_API });
    if (!(await user.matchPassword(req.body.password))) return res.render('shared/login', { error: 'Wrong password', panel: 'owner', color: '#8e44ad', title: 'Owner', apiBase: process.env.BASE_URL_API });
    req.session.panelUserId = user._id;
    user.lastLogin = new Date();
    await user.save();
    res.redirect('/');
});

router.get('/logout', (req, res) => req.session.destroy(() => res.redirect('/login')));

router.use(panelSession(['owner']));

router.get('/', async (req, res) => {
    const [totalUsers, totalSellers, totalAdmins, totalProducts, totalOrders, revenueAgg, pendingOrders, pendingApps, recentOrders] = await Promise.all([
        User.countDocuments({ role: 'user' }),
        User.countDocuments({ role: 'seller' }),
        User.countDocuments({ role: 'admin' }),
        Product.countDocuments(),
        Order.countDocuments(),
        Order.aggregate([{ $match: { paymentStatus: 'paid' } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
        Order.countDocuments({ orderStatus: 'pending' }),
        SellerApp.countDocuments({ status: 'pending' }),
        Order.find().populate('user', 'name email').sort({ createdAt: -1 }).limit(8)
    ]);
    res.render('owner/dashboard', {
        stats: { totalUsers, totalSellers, totalAdmins, totalProducts, totalOrders, totalRevenue: revenueAgg[0]?.total || 0, pendingOrders, pendingSellerApplications: pendingApps, recentOrders }
    });
});

router.get('/admins', async (req, res) => {
    const admins = await User.find({ role: 'admin' }).sort({ createdAt: -1 });
    res.render('owner/admins', { admins });
});

router.get('/users', async (req, res) => {
    const users = await User.find().sort({ createdAt: -1 });
    res.render('owner/users', { users });
});

router.get('/sellers', async (req, res) => {
    const sellers = await User.find({ role: 'seller' }).sort({ createdAt: -1 });
    res.render('owner/sellers', { sellers });
});

router.get('/applications', async (req, res) => {
    const apps = await SellerApp.find().populate('user', 'name email phone').sort({ createdAt: -1 });
    res.render('owner/applications', { apps });
});

router.get('/products', async (req, res) => {
    const products = await Product.find().populate('category', 'name').populate('seller', 'name sellerProfile.shopName').sort({ createdAt: -1 });
    res.render('owner/products', { products });
});

router.get('/orders', async (req, res) => {
    const orders = await Order.find().populate('user', 'name email').populate('sellers', 'name sellerProfile.shopName').sort({ createdAt: -1 });
    res.render('owner/orders', { orders });
});

router.get('/system', (req, res) => {
    const sslConfig = getConfig();
    res.render('owner/system', { sslConfig });
});

module.exports = router;
