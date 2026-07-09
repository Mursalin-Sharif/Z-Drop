const User = require('../models/User');
const Order = require('../models/Order');
const Product = require('../models/Product');
const SellerApp = require('../models/SellerApplication');

// ADMIN: Manage users & sellers only (NOT orders, NOT products)
exports.getUsers = async (req, res) => {
    const { role } = req.query;
    const q = role ? { role } : { role: { $in: ['user', 'seller'] } };
    const users = await User.find(q).sort({ createdAt: -1 });
    res.json({ success: true, count: users.length, users });
};

exports.toggleUserStatus = async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false });
    if (user.role === 'owner') return res.status(403).json({ success: false, message: 'Cannot modify owner' });
    if (user.role === 'admin' && req.user.role !== 'owner')
        return res.status(403).json({ success: false, message: 'Only owner can modify admins' });
    user.isActive = !user.isActive;
    await user.save();
    res.json({ success: true, user });
};

exports.deleteUser = async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false });
    if (user.role === 'owner') return res.status(403).json({ success: false, message: 'Cannot delete owner' });
    if (user.role === 'admin' && req.user.role !== 'owner')
        return res.status(403).json({ success: false, message: 'Only owner can delete admins' });
    await user.deleteOne();
    res.json({ success: true });
};

// OWNER-only: manage admins
exports.createAdmin = async (req, res) => {
    try {
        const { name, email, phone, password } = req.body;
        const exists = await User.findOne({ email });
        if (exists) return res.status(400).json({ success: false, message: 'Email already used' });
        const admin = await User.create({ name, email, phone, password, role: 'admin' });
        res.status(201).json({ success: true, admin: admin.toSafeObject() });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

exports.demoteAdmin = async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user || user.role !== 'admin') return res.status(404).json({ success: false, message: 'Admin not found' });
    user.role = 'user';
    await user.save();
    res.json({ success: true, message: `${user.name} demoted to user` });
};

// ==================== DASHBOARDS ====================
exports.ownerStats = async (req, res) => {
    const [totalUsers, totalSellers, totalAdmins, totalProducts, totalOrders, revenueAgg, pendingOrders, pendingApps, recentOrders] = await Promise.all([
        User.countDocuments({ role: 'user' }),
        User.countDocuments({ role: 'seller' }),
        User.countDocuments({ role: 'admin' }),
        Product.countDocuments(),
        Order.countDocuments(),
        Order.aggregate([{ $match: { paymentStatus: 'paid' } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
        Order.countDocuments({ orderStatus: 'pending' }),
        SellerApp.countDocuments({ status: 'pending' }),
        Order.find().populate('user', 'name email').sort({ createdAt: -1 }).limit(10)
    ]);
    res.json({
        success: true,
        stats: {
            totalUsers, totalSellers, totalAdmins, totalProducts, totalOrders,
            totalRevenue: revenueAgg[0]?.total || 0,
            pendingOrders, pendingSellerApplications: pendingApps, recentOrders
        }
    });
};

exports.adminStats = async (req, res) => {
    const [totalUsers, totalSellers, pendingApps, recentApps] = await Promise.all([
        User.countDocuments({ role: 'user' }),
        User.countDocuments({ role: 'seller' }),
        SellerApp.countDocuments({ status: 'pending' }),
        SellerApp.find({ status: 'pending' }).populate('user', 'name email').sort({ createdAt: -1 }).limit(5)
    ]);
    res.json({ success: true, stats: { totalUsers, totalSellers, pendingSellerApplications: pendingApps, recentApplications: recentApps } });
};

exports.sellerStats = async (req, res) => {
    const sellerId = req.user._id;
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
    res.json({
        success: true,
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
};
