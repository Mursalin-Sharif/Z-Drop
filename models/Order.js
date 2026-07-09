const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: String,
    image: String,
    price: Number,
    quantity: { type: Number, required: true, min: 1 },
    shippingStatus: {
        type: String,
        enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'],
        default: 'pending'
    },
    trackingNumber: { type: String, default: '' },
    shippedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
}, { _id: true });

const orderSchema = new mongoose.Schema({
    orderNumber: { type: String, unique: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    items: [orderItemSchema],
    sellers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true }],

    shipping: {
        fullName: { type: String, required: true },
        phone: { type: String, required: true },
        email: String,
        division: String,
        district: String,
        area: String,
        street: String,
        postcode: String,
    },

    subtotal: { type: Number, required: true },
    shippingFee: { type: Number, default: 60 },
    discount: { type: Number, default: 0 },
    couponCode: { type: String, default: '' },
    total: { type: Number, required: true },

    // 🔒 Payment is always SSLCommerz (no cod, no other)
    paymentMethod: { type: String, default: 'sslcommerz', immutable: true },
    paymentStatus: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending' },
    transactionId: { type: String, default: '', index: true },
    sslValId: { type: String, default: '' },
    paymentDetails: { type: Object, default: {} },
    paidAt: { type: Date, default: null },
    gatewayUrl: { type: String, default: '' },

    orderStatus: {
        type: String,
        enum: ['pending', 'confirmed', 'processing', 'shipped', 'partially_shipped', 'delivered', 'cancelled'],
        default: 'pending'
    },
    statusHistory: [{
        status: String,
        note: String,
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        at: { type: Date, default: Date.now }
    }],
}, { timestamps: true });

orderSchema.pre('save', async function(next) {
    if (!this.orderNumber) {
        const count = await mongoose.model('Order').countDocuments();
        const yr = new Date().getFullYear();
        this.orderNumber = `ZD-${yr}-${String(count + 1).padStart(6, '0')}`;
    }
    if (this.isModified('items')) {
        this.sellers = [...new Set(this.items.map(i => i.seller.toString()))].map(id => new mongoose.Types.ObjectId(id));
    }
    next();
});

orderSchema.methods.recomputeStatus = function() {
    const statuses = this.items.map(i => i.shippingStatus);
    if (statuses.every(s => s === 'delivered')) this.orderStatus = 'delivered';
    else if (statuses.every(s => s === 'cancelled')) this.orderStatus = 'cancelled';
    else if (statuses.some(s => s === 'shipped') && statuses.some(s => s !== 'shipped' && s !== 'delivered')) this.orderStatus = 'partially_shipped';
    else if (statuses.every(s => s === 'shipped' || s === 'delivered')) this.orderStatus = 'shipped';
    else if (statuses.some(s => s === 'processing')) this.orderStatus = 'processing';
    else if (statuses.every(s => s === 'confirmed')) this.orderStatus = 'confirmed';
    else this.orderStatus = 'pending';
};

module.exports = mongoose.model('Order', orderSchema);
