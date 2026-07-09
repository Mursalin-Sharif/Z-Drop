const Cart = require('../models/Cart');
const Product = require('../models/Product');

exports.getCart = async (req, res) => {
    let cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
    if (!cart) cart = await Cart.create({ user: req.user._id, items: [] });
    res.json({ success: true, cart });
};

exports.addToCart = async (req, res) => {
    try {
        const { productId, quantity = 1 } = req.body;
        const product = await Product.findById(productId);
        if (!product || !product.isActive) return res.status(400).json({ success: false, message: 'Product unavailable' });
        if (product.stock < quantity) return res.status(400).json({ success: false, message: 'Not enough stock' });

        let cart = await Cart.findOne({ user: req.user._id });
        if (!cart) cart = await Cart.create({ user: req.user._id, items: [] });

        const existing = cart.items.find(i => i.product.toString() === productId);
        if (existing) existing.quantity += Number(quantity);
        else cart.items.push({ product: productId, quantity: Number(quantity) });

        await cart.save();
        await cart.populate('items.product');
        res.json({ success: true, message: 'Added to cart', cart });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

exports.updateCartItem = async (req, res) => {
    try {
        const { quantity } = req.body;
        const cart = await Cart.findOne({ user: req.user._id });
        if (!cart) return res.status(404).json({ success: false });
        const item = cart.items.find(i => i.product.toString() === req.params.productId);
        if (!item) return res.status(404).json({ success: false });
        if (quantity <= 0) {
            cart.items = cart.items.filter(i => i.product.toString() !== req.params.productId);
        } else {
            item.quantity = quantity;
        }
        await cart.save();
        await cart.populate('items.product');
        res.json({ success: true, cart });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

exports.removeFromCart = async (req, res) => {
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return res.status(404).json({ success: false });
    cart.items = cart.items.filter(i => i.product.toString() !== req.params.productId);
    await cart.save();
    await cart.populate('items.product');
    res.json({ success: true, cart });
};

exports.clearCart = async (req, res) => {
    await Cart.findOneAndUpdate({ user: req.user._id }, { items: [] });
    res.json({ success: true });
};
