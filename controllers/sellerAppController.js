const SellerApp = require('../models/SellerApplication');
const User = require('../models/User');

exports.apply = async (req, res) => {
    try {
        if (req.user.role === 'seller') return res.status(400).json({ success: false, message: 'You are already a seller' });

        const existing = await SellerApp.findOne({ user: req.user._id, status: { $in: ['pending', 'more_info_needed'] } });
        if (existing) return res.status(400).json({ success: false, message: 'You have a pending application. Please wait.' });

        const { shopName, description, businessType, ownerName, ownerPhone, ownerNID, address, bankInfo } = req.body;
        if (!shopName || !description || !ownerName || !ownerPhone || !ownerNID)
            return res.status(400).json({ success: false, message: 'All required fields must be filled' });

        const data = { user: req.user._id, shopName, description, businessType, ownerName, ownerPhone, ownerNID, address, bankInfo, status: 'pending' };
        if (req.files?.nidImage) data.nidImage = `/uploads/${req.files.nidImage[0].filename}`;
        if (req.files?.tradeLicense) data.tradeLicense = `/uploads/${req.files.tradeLicense[0].filename}`;
        if (req.files?.shopLogo) data.shopLogo = `/uploads/${req.files.shopLogo[0].filename}`;

        const app = await SellerApp.create(data);
        res.status(201).json({ success: true, message: 'Application submitted! Owner or Admin will review it soon.', application: app });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

exports.myApplication = async (req, res) => {
    const app = await SellerApp.findOne({ user: req.user._id }).sort({ createdAt: -1 });
    res.json({ success: true, application: app });
};

exports.listApplications = async (req, res) => {
    const { status } = req.query;
    const q = status ? { status } : {};
    const apps = await SellerApp.find(q).populate('user', 'name email phone').sort({ createdAt: -1 });
    res.json({ success: true, count: apps.length, applications: apps });
};

exports.getApplication = async (req, res) => {
    const app = await SellerApp.findById(req.params.id).populate('user', 'name email phone').populate('reviewedBy', 'name email');
    if (!app) return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, application: app });
};

// Both Owner + Admin can approve
exports.approve = async (req, res) => {
    try {
        const app = await SellerApp.findById(req.params.id);
        if (!app) return res.status(404).json({ success: false, message: 'Not found' });
        if (app.status === 'approved') return res.status(400).json({ success: false, message: 'Already approved' });

        const user = await User.findById(app.user);
        user.role = 'seller';
        user.sellerProfile = {
            shopName: app.shopName,
            shopLogo: app.shopLogo,
            description: app.description,
            approvedAt: new Date(),
            approvedBy: req.user._id,
            totalSales: 0, totalRevenue: 0, rating: 0,
        };
        await user.save();

        app.status = 'approved';
        app.reviewedBy = req.user._id;
        app.reviewedAt = new Date();
        app.adminNote = req.body.note || `Approved by ${req.user.role}`;
        await app.save();

        res.json({ success: true, message: `${user.name} is now a seller!`, user: user.toSafeObject(), application: app });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

exports.reject = async (req, res) => {
    try {
        const app = await SellerApp.findById(req.params.id);
        if (!app) return res.status(404).json({ success: false, message: 'Not found' });
        app.status = 'rejected';
        app.rejectionReason = req.body.reason || 'Application does not meet requirements';
        app.reviewedBy = req.user._id;
        app.reviewedAt = new Date();
        await app.save();
        res.json({ success: true, message: 'Application rejected', application: app });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

exports.deleteApplication = async (req, res) => {
    try {
        const app = await SellerApp.findById(req.params.id);
        if (!app) return res.status(404).json({ success: false, message: 'Not found' });
        await app.deleteOne();
        res.json({ success: true, message: 'Application deleted' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

exports.revokeSeller = async (req, res) => {
    try {
        const user = await User.findById(req.params.userId);
        if (!user || user.role !== 'seller') return res.status(404).json({ success: false, message: 'Seller not found' });
        user.role = 'user';
        await user.save();
        await require('../models/Product').updateMany({ seller: user._id }, { isActive: false });
        res.json({ success: true, message: `${user.name} demoted. Products hidden.` });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};
