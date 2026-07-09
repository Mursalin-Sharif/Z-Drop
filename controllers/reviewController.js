const Review = require('../models/Review');
const Product = require('../models/Product');
const Order = require('../models/Order');

// GET reviews for a product (public)
exports.getProductReviews = async (req, res) => {
    try {
        const reviews = await Review.find({ product: req.params.productId })
            .sort({ createdAt: -1 })
            .limit(50);

        // Aggregate stats
        const agg = await Review.aggregate([
            { $match: { product: require('mongoose').Types.ObjectId.createFromHexString(req.params.productId) } },
            { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 },
                dist: { $push: '$rating' } } }
        ]);
        const stats = agg[0] || { avg: 0, count: 0, dist: [] };
        const distribution = [0, 0, 0, 0, 0];
        stats.dist?.forEach(r => distribution[r - 1]++);

        res.json({
            success: true, reviews,
            stats: { avg: stats.avg?.toFixed(1) || 0, count: stats.count || 0, distribution }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// POST create review (user must be logged in)
exports.createReview = async (req, res) => {
    try {
        const { productId, rating, comment } = req.body;
        if (!productId || !rating || !comment)
            return res.status(400).json({ success: false, message: 'Product, rating, and comment required' });
        if (rating < 1 || rating > 5)
            return res.status(400).json({ success: false, message: 'Rating must be 1-5' });

        const product = await Product.findById(productId);
        if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

        // Check if user has purchased this product (verified badge)
        const orderExists = await Order.exists({
            user: req.user._id,
            paymentStatus: 'paid',
            'items.product': productId
        });

        // Check if already reviewed
        const existing = await Review.findOne({ product: productId, user: req.user._id });
        if (existing) {
            existing.rating = rating;
            existing.comment = comment;
            await existing.save();
            await updateProductRating(productId);
            return res.json({ success: true, message: 'Review updated', review: existing });
        }

        const review = await Review.create({
            product: productId,
            user: req.user._id,
            userName: req.user.name,
            rating: Number(rating),
            comment: comment.trim(),
            verified: !!orderExists,
        });

        await updateProductRating(productId);
        res.status(201).json({ success: true, message: 'Review posted!', review });
    } catch (err) {
        if (err.code === 11000) return res.status(400).json({ success: false, message: 'You already reviewed this product' });
        res.status(500).json({ success: false, message: err.message });
    }
};

// Update product rating (aggregate)
async function updateProductRating(productId) {
    const agg = await Review.aggregate([
        { $match: { product: require('mongoose').Types.ObjectId.createFromHexString(productId.toString()) } },
        { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } }
    ]);
    if (agg[0]) {
        await Product.findByIdAndUpdate(productId, {
            rating: parseFloat(agg[0].avg.toFixed(1)),
            reviewCount: agg[0].count
        });
    }
}

// DELETE own review
exports.deleteReview = async (req, res) => {
    try {
        const review = await Review.findById(req.params.id);
        if (!review) return res.status(404).json({ success: false, message: 'Not found' });
        if (review.user.toString() !== req.user._id.toString() && req.user.role !== 'owner')
            return res.status(403).json({ success: false, message: 'Not your review' });
        const productId = review.product;
        await review.deleteOne();
        await updateProductRating(productId);
        res.json({ success: true, message: 'Review deleted' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// Like a review
exports.likeReview = async (req, res) => {
    try {
        const review = await Review.findById(req.params.id);
        if (!review) return res.status(404).json({ success: false });
        const already = review.likedBy.some(u => u.toString() === req.user._id.toString());
        if (already) {
            review.likedBy = review.likedBy.filter(u => u.toString() !== req.user._id.toString());
            review.likes = Math.max(0, review.likes - 1);
        } else {
            review.likedBy.push(req.user._id);
            review.likes += 1;
        }
        await review.save();
        res.json({ success: true, likes: review.likes, liked: !already });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// Seller reply to review on their product
exports.sellerReply = async (req, res) => {
    try {
        const review = await Review.findById(req.params.id).populate('product');
        if (!review) return res.status(404).json({ success: false });
        if (review.product.seller.toString() !== req.user._id.toString() && req.user.role !== 'owner')
            return res.status(403).json({ success: false, message: 'Not your product' });
        review.sellerReply = { text: req.body.text, repliedAt: new Date() };
        await review.save();
        res.json({ success: true, review });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};
