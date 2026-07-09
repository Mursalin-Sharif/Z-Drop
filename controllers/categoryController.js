const Category = require('../models/Category');

exports.getCategories = async (req, res) => {
    const cats = await Category.find({ isActive: true }).sort({ order: 1, name: 1 });
    res.json({ success: true, categories: cats });
};

exports.createCategory = async (req, res) => {
    try {
        const cat = await Category.create(req.body);
        res.status(201).json({ success: true, category: cat });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

exports.updateCategory = async (req, res) => {
    try {
        const cat = await Category.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!cat) return res.status(404).json({ success: false });
        res.json({ success: true, category: cat });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

exports.deleteCategory = async (req, res) => {
    await Category.findByIdAndDelete(req.params.id);
    res.json({ success: true });
};
