const router = require('express').Router();
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Category = require('../models/Category');
const SellerApp = require('../models/SellerApplication');
const { panelSession } = require('../middleware/auth');

// Login page
router.get('/login', (req, res) => {
    if (req.session?.panelUserId) return res.redirect('/');
    res.render('shared/login', { error: null, panel: 'seller', color: '#2ecc71', title: 'Seller', apiBase: process.env.BASE_URL_API });
});

router.post('/login', async (req, res) => {
    const user = await User.findOne({ email: req.body.email?.toLowerCase() }).select('+password');
    if (!user) return res.render('shared/login', { error: 'Account not found', panel: 'seller', color: '#2ecc71', title: 'Seller', apiBase: process.env.BASE_URL_API });
    if (!(await user.matchPassword(req.body.password)))
        return res.render('shared/login', { error: 'Wrong password', panel: 'seller', color: '#2ecc71', title: 'Seller', apiBase: process.env.BASE_URL_API });

    if (user.role === 'user') {
        const app = await SellerApp.findOne({ user: user._id }).sort({ createdAt: -1 });
        return res.render('seller/apply-status', { user, app });
    }
    if (!['seller', 'owner'].includes(user.role))
        return res.render('shared/login', { error: 'Not authorized as seller', panel: 'seller', color: '#2ecc71', title: 'Seller', apiBase: process.env.BASE_URL_API });

    req.session.panelUserId = user._id;
    user.lastLogin = new Date();
    await user.save();
    res.redirect('/');
});

router.get('/logout', (req, res) => req.session.destroy(() => res.redirect('/login')));

// Public seller application page
router.get('/apply', (req, res) => res.render('seller/apply', { apiBase: process.env.BASE_URL_API }));

router.use(panelSession(['seller', 'owner']));

router.get('/', async (req, res) => {
    const sellerId = req.panelUser._id;
    const [totalProducts, activeProducts, pendingOrdersCount, paidOrdersAgg, recentOrders] = await Promise.all([
        Product.countDocuments({ seller: sellerId }),
        Product.countDocuments({ seller: sellerId, isActive: true }),
        Order.countDocuments({ sellers: sellerId, paymentStatus: 'paid', orderStatus: { $in: ['pending', 'confirmed', 'processing'] } }),
        Order.aggregate([
            { $match: { sellers: sellerId, paymentStatus: 'paid' } },
            { $unwind: '$items' },
            { $match: { 'items.seller': sellerId } },
            { $group: { _id: null, revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } }, sold: { $sum: '$items.quantity' } } }
        ]),
        Order.find({ sellers: sellerId, paymentStatus: 'paid' }).populate('user', 'name email').sort({ createdAt: -1 }).limit(8)
    ]);

    res.render('seller/dashboard', {
        stats: {
            totalProducts, activeProducts, pendingOrders: pendingOrdersCount,
            totalRevenue: paidOrdersAgg[0]?.revenue || 0,
            itemsSold: paidOrdersAgg[0]?.sold || 0,
            recentOrders: recentOrders.map(o => ({
                ...o.toObject(),
                myItems: o.items.filter(i => i.seller.toString() === sellerId.toString())
            }))
        }
    });
});

router.get('/products', async (req, res) => {
    const products = await Product.find({ seller: req.panelUser._id }).populate('category', 'name').sort({ createdAt: -1 });
    const categories = await Category.find({ isActive: true }).sort({ name: 1 });
    res.render('seller/products', { products, categories });
});

router.get('/orders', async (req, res) => {
    const sellerId = req.panelUser._id;
    const orders = await Order.find({ sellers: sellerId, paymentStatus: 'paid' }).populate('user', 'name email').sort({ createdAt: -1 });
    const enriched = orders.map(o => {
        const myItems = o.items.filter(i => i.seller.toString() === sellerId.toString());
        const mySubtotal = myItems.reduce((s, i) => s + i.price * i.quantity, 0);
        return { ...o.toObject(), myItems, mySubtotal };
    });
    res.render('seller/orders', { orders: enriched });
});

router.get('/shop', (req, res) => {
    res.render('seller/shop');
});

module.exports = router;
