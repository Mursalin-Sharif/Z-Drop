const Product = require('../models/Product');
const Category = require('../models/Category');

exports.getProducts = async (req, res) => {
    try {
        const { category, search, minPrice, maxPrice, sort, page = 1, limit = 20, flashSale, featured, seller } = req.query;
        const query = { isActive: true, approvalStatus: 'approved' };

        if (category) {
            const cat = await Category.findOne({ $or: [{ slug: category }, ...(category.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: category }] : [])] });
            if (cat) query.category = cat._id;
            else query.category = null;   // Invalid category = no results
        }
        if (seller) query.seller = seller;
        if (search) query.title = { $regex: search, $options: 'i' };
        if (minPrice || maxPrice) {
            query.price = {};
            if (minPrice) query.price.$gte = Number(minPrice);
            if (maxPrice) query.price.$lte = Number(maxPrice);
        }
        if (flashSale === 'true') query.isFlashSale = true;
        if (featured === 'true') query.isFeatured = true;

        let sortOption = { createdAt: -1 };
        if (sort === 'price_asc') sortOption = { price: 1 };
        if (sort === 'price_desc') sortOption = { price: -1 };
        if (sort === 'popular') sortOption = { sold: -1 };
        if (sort === 'rating') sortOption = { rating: -1 };

        const skip = (Number(page) - 1) * Number(limit);
        const [products, total] = await Promise.all([
            Product.find(query)
                .populate('category', 'name slug icon')
                .populate('seller', 'name sellerProfile.shopName sellerProfile.shopLogo sellerProfile.rating')
                .sort(sortOption).skip(skip).limit(Number(limit)),
            Product.countDocuments(query)
        ]);

        res.json({ success: true, count: products.length, total, totalPages: Math.ceil(total / limit), currentPage: Number(page), products });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

exports.getProduct = async (req, res) => {
    try {
        const isId = req.params.id.match(/^[0-9a-fA-F]{24}$/);
        const product = await Product.findOne({
            $or: [isId ? { _id: req.params.id } : { slug: req.params.id }]
        })
        .populate('category', 'name slug')
        .populate('seller', 'name email sellerProfile');

        if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

        // Increment view count
        product.views = (product.views || 0) + 1;
        await product.save();

        // Related products from same category
        const related = await Product.find({
            category: product.category._id,
            _id: { $ne: product._id },
            isActive: true
        }).limit(6).select('title price oldPrice mainImage rating');

        res.json({ success: true, product, related });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// ==================== SELLER: My Products ====================
exports.getMyProducts = async (req, res) => {
    const products = await Product.find({ seller: req.user._id })
        .populate('category', 'name')
        .sort({ createdAt: -1 });
    res.json({ success: true, count: products.length, products });
};

exports.createProduct = async (req, res) => {
    try {
        if (!['seller', 'owner'].includes(req.user.role))
            return res.status(403).json({ success: false, message: 'Only sellers can create products. Admin cannot add products.' });

        const { title, price, stock, category, description, oldPrice, brand, badge, isFlashSale, mainImage, sku, warranty } = req.body;

        if (!title || title.length < 3) return res.status(400).json({ success: false, message: 'Title required (min 3 chars)' });
        if (!price || price < 1) return res.status(400).json({ success: false, message: 'Valid price required' });
        if (!category) return res.status(400).json({ success: false, message: 'Category required' });
        if (stock === undefined || stock < 0) return res.status(400).json({ success: false, message: 'Stock required (0 or more)' });

        const data = {
            title: title.trim(), price: Number(price), stock: Number(stock), category,
            seller: req.user._id,
            description, oldPrice: Number(oldPrice) || 0, brand, badge, sku, warranty,
            isFlashSale: isFlashSale === true || isFlashSale === 'true',
        };

        // Handle images
        if (req.files && req.files.length) {
            data.images = req.files.map(f => `/uploads/${f.filename}`);
            data.mainImage = data.images[0];
        } else if (mainImage) {
            data.images = [mainImage];
            data.mainImage = mainImage;
        } else {
            return res.status(400).json({ success: false, message: 'Product image required' });
        }

        // Parse specifications if sent as string
        if (req.body.specifications) {
            try {
                data.specifications = typeof req.body.specifications === 'string'
                    ? JSON.parse(req.body.specifications)
                    : req.body.specifications;
            } catch (e) { data.specifications = []; }
        }

        const product = await Product.create(data);
        res.status(201).json({ success: true, message: 'Product created successfully', product });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

exports.updateProduct = async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

        // ⭐ CRITICAL: Only the seller who OWNS this product can edit
        // Admin can NOT edit products (they can only hide/moderate)
        if (product.seller.toString() !== req.user._id.toString() && req.user.role !== 'owner')
            return res.status(403).json({ success: false, message: 'You can only edit your OWN products. Other sellers products belong to them.' });

        const data = { ...req.body };
        delete data.seller;              // never transfer ownership
        delete data.sold;
        if (req.user.role !== 'owner') {
            delete data.approvalStatus;
            delete data.isFeatured;
        }
        if (data.price) data.price = Number(data.price);
        if (data.oldPrice) data.oldPrice = Number(data.oldPrice);
        if (data.stock !== undefined) data.stock = Number(data.stock);

        if (req.files && req.files.length) {
            data.images = req.files.map(f => `/uploads/${f.filename}`);
            data.mainImage = data.images[0];
        }

        Object.assign(product, data);
        await product.save();
        res.json({ success: true, message: 'Product updated', product });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

exports.deleteProduct = async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

        // Only owner-seller or platform owner can delete
        if (product.seller.toString() !== req.user._id.toString() && req.user.role !== 'owner')
            return res.status(403).json({ success: false, message: 'You can only delete your OWN products' });

        await product.deleteOne();
        res.json({ success: true, message: 'Product deleted' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// Admin/Owner can only hide/feature — NOT delete/edit other sellers' products
exports.moderateProduct = async (req, res) => {
    try {
        const { isActive, isFeatured, approvalStatus, moderationNote } = req.body;
        const updates = {};
        if (typeof isActive === 'boolean') updates.isActive = isActive;
        if (typeof isFeatured === 'boolean') updates.isFeatured = isFeatured;
        if (approvalStatus) updates.approvalStatus = approvalStatus;
        if (moderationNote) updates.moderationNote = moderationNote;

        const product = await Product.findByIdAndUpdate(req.params.id, updates, { new: true });
        if (!product) return res.status(404).json({ success: false, message: 'Not found' });
        res.json({ success: true, product });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};
