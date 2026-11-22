const Category = require('../models/Category');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');
const { sendSuccess, sendMessage } = require('../utils/response');
const { pick, findOrFail } = require('../utils/helpers');

const CATEGORY_FIELDS = ['name', 'description'];

const listCategories = async (req, res) => {
  const categories = await Category.find().sort({ name: 1 });
  return sendSuccess(res, categories);
};

const getCategory = async (req, res) => {
  const category = await findOrFail(Category, req.params.id, 'Category');
  return sendSuccess(res, category);
};

const createCategory = async (req, res) => {
  const category = await Category.create(pick(req.body, CATEGORY_FIELDS));
  return sendSuccess(res, category, 201);
};

const updateCategory = async (req, res) => {
  const category = await findOrFail(Category, req.params.id, 'Category');
  Object.assign(category, pick(req.body, CATEGORY_FIELDS));
  await category.save();
  return sendSuccess(res, category);
};

const deleteCategory = async (req, res) => {
  // A category that still has products cannot be removed, so no product is left without one
  const inUse = await Product.exists({ category: req.params.id });
  if (inUse) throw new ApiError(409, 'This category still has products. Move or remove them first.');
  const category = await Category.findByIdAndDelete(req.params.id);
  if (!category) throw new ApiError(404, 'Category not found');
  return sendMessage(res, 'Category deleted');
};

module.exports = { listCategories, getCategory, createCategory, updateCategory, deleteCategory };
