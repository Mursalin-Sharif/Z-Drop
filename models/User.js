const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const validator = require('validator');

const addressSchema = new mongoose.Schema({
    label: { type: String, default: 'Home' },
    fullName: String,
    phone: String,
    division: String,
    district: String,
    area: String,
    street: String,
    postcode: String,
    isDefault: { type: Boolean, default: false }
}, { _id: true });

const userSchema = new mongoose.Schema({
    name: { type: String, required: [true, 'Name is required'], trim: true, minlength: 2 },
    email: {
        type: String, required: [true, 'Email is required'], unique: true, lowercase: true, trim: true,
        validate: [validator.isEmail, 'Invalid email format']
    },
    phone: { type: String, trim: true },
    password: { type: String, required: [true, 'Password is required'], minlength: [6, 'Password min 6 chars'], select: false },

    role: {
        type: String,
        enum: ['owner', 'admin', 'seller', 'user'],
        default: 'user'
    },

    // Profile customization
    avatar: { type: String, default: '' },
    gender: { type: String, enum: ['', 'male', 'female', 'other'], default: '' },
    dateOfBirth: { type: Date, default: null },
    bio: { type: String, maxlength: 500, default: '' },

    addresses: [addressSchema],

    sellerProfile: {
        shopName: { type: String, default: '' },
        shopLogo: { type: String, default: '' },
        shopBanner: { type: String, default: '' },
        description: { type: String, default: '' },
        approvedAt: { type: Date, default: null },
        approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        totalSales: { type: Number, default: 0 },
        totalRevenue: { type: Number, default: 0 },
        rating: { type: Number, default: 0 },
    },

    isActive: { type: Boolean, default: true },
    emailVerified: { type: Boolean, default: false },
    lastLogin: { type: Date, default: null },
}, { timestamps: true });

userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) return next();
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

userSchema.methods.matchPassword = async function (entered) {
    return await bcrypt.compare(entered, this.password);
};

userSchema.methods.toSafeObject = function () {
    const obj = this.toObject();
    delete obj.password;
    return obj;
};

module.exports = mongoose.model('User', userSchema);
