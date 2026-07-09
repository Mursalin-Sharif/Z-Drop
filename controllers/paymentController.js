const Order = require('../models/Order');
const Product = require('../models/Product');
const { validatePayment } = require('../payment/sslcommerz');

exports.paymentSuccess = async (req, res) => {
    try {
        const { val_id, card_type } = req.body;
        const order = await Order.findById(req.params.orderId);
        if (!order) return res.redirect(`${process.env.BASE_URL_SHOP}/payment-failed?error=order_not_found`);

        const { valid, details } = await validatePayment(val_id);

        if (valid) {
            order.paymentStatus = 'paid';
            order.orderStatus = 'confirmed';
            order.sslValId = val_id;
            order.paidAt = new Date();
            order.paymentDetails = { ...req.body, ...details };
            order.items.forEach(i => i.shippingStatus = 'confirmed');
            order.statusHistory.push({ status: 'confirmed', note: `Payment received via ${card_type || 'gateway'}` });
            await order.save();
            return res.redirect(`${process.env.BASE_URL_SHOP}/payment-success.html?order=${order.orderNumber}`);
        } else {
            order.paymentStatus = 'failed';
            await order.save();
            return res.redirect(`${process.env.BASE_URL_SHOP}/payment-failed.html?order=${order.orderNumber}`);
        }
    } catch (err) {
        console.error('paymentSuccess error:', err);
        res.redirect(`${process.env.BASE_URL_SHOP}/payment-failed.html`);
    }
};

exports.paymentFail = async (req, res) => {
    try {
        const order = await Order.findById(req.params.orderId);
        if (order) {
            order.paymentStatus = 'failed';
            order.statusHistory.push({ status: 'pending', note: 'Payment failed at gateway' });
            for (const it of order.items) {
                await Product.findByIdAndUpdate(it.product, { $inc: { stock: it.quantity, sold: -it.quantity } });
            }
            await order.save();
        }
        res.redirect(`${process.env.BASE_URL_SHOP}/payment-failed.html?order=${order?.orderNumber || ''}`);
    } catch (err) {
        res.redirect(`${process.env.BASE_URL_SHOP}/payment-failed.html`);
    }
};

exports.paymentCancel = async (req, res) => {
    try {
        const order = await Order.findById(req.params.orderId);
        if (order) {
            order.paymentStatus = 'failed';
            order.orderStatus = 'cancelled';
            order.statusHistory.push({ status: 'cancelled', note: 'Payment cancelled by user' });
            for (const it of order.items) {
                await Product.findByIdAndUpdate(it.product, { $inc: { stock: it.quantity, sold: -it.quantity } });
            }
            await order.save();
        }
        res.redirect(`${process.env.BASE_URL_SHOP}/payment-cancelled.html?order=${order?.orderNumber || ''}`);
    } catch (err) {
        res.redirect(`${process.env.BASE_URL_SHOP}/payment-cancelled.html`);
    }
};

exports.paymentIPN = async (req, res) => {
    try {
        const { tran_id, val_id } = req.body;
        const order = await Order.findOne({ transactionId: tran_id });
        if (!order) return res.status(404).json({ received: false });

        const { valid, details } = await validatePayment(val_id);
        if (valid && order.paymentStatus !== 'paid') {
            order.paymentStatus = 'paid';
            order.orderStatus = 'confirmed';
            order.sslValId = val_id;
            order.paidAt = new Date();
            order.paymentDetails = { ...req.body, ...details };
            order.items.forEach(i => { if (i.shippingStatus === 'pending') i.shippingStatus = 'confirmed'; });
            await order.save();
        }
        res.json({ received: true });
    } catch (err) {
        res.status(500).json({ received: false, error: err.message });
    }
};
