const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
    title: { type: String, required: [true, 'Title is required'], trim: true, minlength: 3 },
    slug: { type: String, unique: true, lowercase: true, index: true },
    description: { type: String, default: '' },

    price: { type: Number, required: [true, 'Price required'], min: [1, 'Price must be > 0'] },
    oldPrice: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    stock: { type: Number, default: 0, min: 0 },
    sold: { type: Number, default: 0 },

    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    brand: { type: String, default: '' },

    // ⭐ Each product belongs to exactly one seller
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    images: [{ type: String }],
    mainImage: { type: String, default: '' },

    // Detail page fields
    specifications: [{ key: String, value: String }],
    features: [{ type: String }],
    sku: { type: String, default: '' },
    warranty: { type: String, default: '' },

    badge: { type: String, enum: ['', 'HOT', 'NEW', 'SALE', 'FLASH'], default: '' },
    isFlashSale: { type: Boolean, default: false },
    flashSaleEnd: { type: Date, default: null },

    rating: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
    views: { type: Number, default: 0 },

    tags: [{ type: String }],

    isActive: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    approvalStatus: {
        type: String,
        enum: ['approved', 'pending_review', 'rejected'],
        default: 'approved'
    },
    moderationNote: { type: String, default: '' },
}, { timestamps: true });

productSchema.pre('save', function(next) {
    if (this.isModified('title') || !this.slug) {
        this.slug = this.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString(36);
    }
    if (this.oldPrice && this.oldPrice > this.price) {
        this.discount = Math.round(((this.oldPrice - this.price) / this.oldPrice) * 100);
    }
    if (this.images && this.images.length && !this.mainImage) {
        this.mainImage = this.images[0];
    }
    next();
});

module.exports = mongoose.model('Product', productSchema);
