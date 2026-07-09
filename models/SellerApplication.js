const mongoose = require('mongoose');

const sellerAppSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    shopName: { type: String, required: true, trim: true },
    shopLogo: { type: String, default: '' },
    description: { type: String, required: true },
    businessType: { type: String, enum: ['individual', 'company', 'brand'], default: 'individual' },

    ownerName: { type: String, required: true },
    ownerPhone: { type: String, required: true },
    ownerNID: { type: String, required: true },
    nidImage: { type: String, default: '' },
    tradeLicense: { type: String, default: '' },

    address: {
        division: String,
        district: String,
        area: String,
        street: String,
    },

    bankInfo: {
        bankName: String,
        branch: String,
        accountName: String,
        accountNumber: String,
    },

    status: {
        type: String,
        enum: ['pending', 'approved', 'rejected', 'more_info_needed'],
        default: 'pending',
        index: true
    },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    adminNote: { type: String, default: '' },
    rejectionReason: { type: String, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('SellerApplication', sellerAppSchema);
