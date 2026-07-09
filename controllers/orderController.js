const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const Cart = require('../models/Cart');
const { initPayment } = require('../payment/sslcommerz');

// ==================== USER: Place order (triggers SSLCommerz) ====================
exports.createOrder = async (req, res) => {
    try {
        const { items, shipping } = req.body;

        if (!items || !items.length) return res.status(400).json({ success: false, message: 'Cart is empty' });
        if (!shipping || !shipping.fullName || !shipping.phone || !shipping.street)
            return res.status(400).json({ success: false, message: 'Complete shipping address required' });

        let subtotal = 0;
        const orderItems = [];

        // Verify each product from DB (never trust client)
        for (const it of items) {
            const product = await Product.findById(it.product);
            if (!product || !product.isActive)
                return res.status(400).json({ success: false, message: `Product unavailable: ${it.product}` });
            if (product.stock < it.quantity)
                return res.status(400).json({ success: false, message: `${product.title} — only ${product.stock} in stock` });

            subtotal += product.price * it.quantity;
            orderItems.push({
                product: product._id,
                seller: product.seller,
                title: product.title,
                image: product.mainImage,
                price: product.price,
                quantity: it.quantity,
                shippingStatus: 'pending'
            });
        }

        const shippingFee = subtotal >= 1000 ? 0 : 60;
        const total = subtotal + shippingFee;

        // Create order
        const order = await Order.create({
            user: req.user._id,
            items: orderItems,
            shipping,
            subtotal, shippingFee, total,
            paymentMethod: 'sslcommerz',
            paymentStatus: 'pending',
            statusHistory: [{ status: 'pending', note: 'Order placed, awaiting payment', by: req.user._id }]
        });

        // Reserve stock
        for (const it of orderItems) {
            await Product.findByIdAndUpdate(it.product, {
                $inc: { stock: -it.quantity, sold: it.quantity }
            });
        }

        // Init SSLCommerz payment
        try {
            const { gatewayUrl, tran_id } = await initPayment({ order, user: req.user, shipping });
            order.transactionId = tran_id;
            order.gatewayUrl = gatewayUrl;
            await order.save();

            // Clear user's cart
            await Cart.findOneAndUpdate({ user: req.user._id }, { $set: { items: [] } });

            return res.json({
                success: true,
                message: 'Redirect to payment',
                order: { _id: order._id, orderNumber: order.orderNumber, total: order.total },
                paymentUrl: gatewayUrl
            });
        } catch (payErr) {
            // Rollback stock
            for (const it of orderItems) {
                await Product.findByIdAndUpdate(it.product, {
                    $inc: { stock: it.quantity, sold: -it.quantity }
                });
            }
            await order.deleteOne();
            return res.status(500).json({ success: false, message: 'Payment gateway error: ' + payErr.message });
        }
    } catch (err) {
        console.error('createOrder error:', err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// ==================== USER: My orders ====================
exports.getMyOrders = async (req, res) => {
    const orders = await Order.find({ user: req.user._id })
        .populate('items.seller', 'name sellerProfile.shopName')
        .sort({ createdAt: -1 });
    res.json({ success: true, orders });
};

exports.getOrder = async (req, res) => {
    try {
        const isId = req.params.id.match(/^[0-9a-fA-F]{24}$/);
        const order = await Order.findOne({
            $or: [isId ? { _id: req.params.id } : null, { orderNumber: req.params.id }].filter(Boolean)
        }).populate('user', 'name email phone').populate('items.seller', 'name sellerProfile.shopName');

        if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

        const isOwner = order.user._id.toString() === req.user._id.toString();
        const isPlatformOwner = req.user.role === 'owner';
        const isSellerInOrder = req.user.role === 'seller' && order.items.some(i => i.seller._id.toString() === req.user._id.toString());

        if (!isOwner && !isPlatformOwner && !isSellerInOrder)
            return res.status(403).json({ success: false, message: 'You cannot view this order' });

        // Seller only sees their own items
        if (isSellerInOrder && !isOwner && !isPlatformOwner) {
            order.items = order.items.filter(i => i.seller._id.toString() === req.user._id.toString());
        }

        res.json({ success: true, order });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// ==================== SELLER: My orders (only orders with my items) ====================
exports.getSellerOrders = async (req, res) => {
    const orders = await Order.find({ sellers: req.user._id, paymentStatus: 'paid' })
        .populate('user', 'name email phone')
        .sort({ createdAt: -1 });

    const filtered = orders.map(o => {
        const myItems = o.items.filter(i => i.seller.toString() === req.user._id.toString());
        const mySubtotal = myItems.reduce((s, i) => s + i.price * i.quantity, 0);
        return {
            _id: o._id, orderNumber: o.orderNumber,
            user: o.user, shipping: o.shipping,
            items: myItems, mySubtotal,
            paymentStatus: o.paymentStatus,
            createdAt: o.createdAt, orderStatus: o.orderStatus,
        };
    });
    res.json({ success: true, count: filtered.length, orders: filtered });
};

// ==================== SELLER: Update shipping status of their own item ====================
exports.updateItemShipping = async (req, res) => {
    try {
        const { status, trackingNumber, note } = req.body;
        const validStatuses = ['confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
        if (!validStatuses.includes(status))
            return res.status(400).json({ success: false, message: 'Invalid status' });

        const order = await Order.findById(req.params.orderId);
        if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

        const item = order.items.id(req.params.itemId);
        if (!item) return res.status(404).json({ success: false, message: 'Item not found' });

        // ⭐ Only the seller who owns this item (or platform owner) can update
        if (item.seller.toString() !== req.user._id.toString() && req.user.role !== 'owner')
            return res.status(403).json({ success: false, message: 'This item is not yours to update' });

        item.shippingStatus = status;
        if (trackingNumber) item.trackingNumber = trackingNumber;
        if (status === 'shipped') item.shippedAt = new Date();
        if (status === 'delivered') item.deliveredAt = new Date();

        order.statusHistory.push({
            status,
            note: note || `Item "${item.title}" → ${status}`,
            by: req.user._id
        });
        order.recomputeStatus();
        await order.save();

        // Credit seller on delivery
        if (status === 'delivered') {
            const seller = await User.findById(item.seller);
            seller.sellerProfile.totalSales = (seller.sellerProfile.totalSales || 0) + item.quantity;
            seller.sellerProfile.totalRevenue = (seller.sellerProfile.totalRevenue || 0) + (item.price * item.quantity);
            await seller.save();
        }

        res.json({ success: true, message: `Status updated to ${status}`, order });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// ==================== OWNER: view all orders (Admin cannot!) ====================
exports.getAllOrdersForOwner = async (req, res) => {
    const orders = await Order.find()
        .populate('user', 'name email')
        .populate('sellers', 'name sellerProfile.shopName')
        .sort({ createdAt: -1 });
    res.json({ success: true, count: orders.length, orders });
};
