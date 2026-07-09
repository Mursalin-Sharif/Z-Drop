const User = require('../models/User');
const { generateToken } = require('../middleware/auth');
const validator = require('validator');

// Signup with proper validation
exports.register = async (req, res) => {
    try {
        const { name, email, phone, password, confirmPassword } = req.body;

        if (!name || name.trim().length < 2) return res.status(400).json({ success: false, message: 'Name must be at least 2 characters' });
        if (!email || !validator.isEmail(email)) return res.status(400).json({ success: false, message: 'Please provide a valid email' });
        if (!password || password.length < 6) return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
        if (confirmPassword !== undefined && password !== confirmPassword) return res.status(400).json({ success: false, message: 'Passwords do not match' });
        if (phone && !validator.isMobilePhone(phone, 'any')) return res.status(400).json({ success: false, message: 'Invalid phone number' });

        const exists = await User.findOne({ email: email.toLowerCase() });
        if (exists) return res.status(400).json({ success: false, message: 'Email already registered. Please login instead.' });

        const user = await User.create({ name: name.trim(), email: email.toLowerCase().trim(), phone, password });
        const token = generateToken(user._id);

        res.cookie('token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000, sameSite: 'lax' });
        res.status(201).json({
            success: true,
            message: 'Account created successfully! Welcome to Z-Drop.',
            token,
            user: user.toSafeObject()
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) return res.status(400).json({ success: false, message: 'Email and password required' });

        const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
        if (!user) return res.status(401).json({ success: false, message: 'Invalid email or password' });
        if (!user.isActive) return res.status(403).json({ success: false, message: 'Your account has been disabled. Contact support.' });

        const isMatch = await user.matchPassword(password);
        if (!isMatch) return res.status(401).json({ success: false, message: 'Invalid email or password' });

        user.lastLogin = new Date();
        await user.save();

        const token = generateToken(user._id);
        res.cookie('token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000, sameSite: 'lax' });

        res.json({
            success: true,
            message: `Welcome back, ${user.name}!`,
            token,
            user: user.toSafeObject()
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

exports.getMe = async (req, res) => {
    res.json({ success: true, user: req.user.toSafeObject() });
};

exports.logout = (req, res) => {
    res.clearCookie('token');
    res.json({ success: true, message: 'Logged out successfully' });
};

// Full profile update
exports.updateProfile = async (req, res) => {
    try {
        const allowed = ['name', 'phone', 'gender', 'dateOfBirth', 'bio', 'avatar'];
        const updates = {};
        allowed.forEach(key => { if (req.body[key] !== undefined) updates[key] = req.body[key]; });

        if (req.file) updates.avatar = `/uploads/${req.file.filename}`;

        const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true });
        res.json({ success: true, message: 'Profile updated', user: user.toSafeObject() });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// Address management
exports.addAddress = async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        const newAddr = req.body;
        if (newAddr.isDefault) user.addresses.forEach(a => a.isDefault = false);
        user.addresses.push(newAddr);
        await user.save();
        res.json({ success: true, addresses: user.addresses });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

exports.updateAddress = async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        const addr = user.addresses.id(req.params.addressId);
        if (!addr) return res.status(404).json({ success: false, message: 'Address not found' });
        Object.assign(addr, req.body);
        if (req.body.isDefault) user.addresses.forEach(a => { if (a._id.toString() !== addr._id.toString()) a.isDefault = false; });
        await user.save();
        res.json({ success: true, addresses: user.addresses });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

exports.deleteAddress = async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        user.addresses = user.addresses.filter(a => a._id.toString() !== req.params.addressId);
        await user.save();
        res.json({ success: true, addresses: user.addresses });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

exports.changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        if (!newPassword || newPassword.length < 6) return res.status(400).json({ success: false, message: 'New password min 6 chars' });
        const user = await User.findById(req.user._id).select('+password');
        if (!(await user.matchPassword(currentPassword))) return res.status(401).json({ success: false, message: 'Current password incorrect' });
        user.password = newPassword;
        await user.save();
        res.json({ success: true, message: 'Password changed successfully' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};
