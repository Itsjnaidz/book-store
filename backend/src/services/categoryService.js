const Category = require("../models/Category");
const Book = require("../models/Book");
const AppError = require("../utils/AppError");

async function listCategories() {
  return Category.find().sort({ name: 1 });
}

async function createCategory(data) {
  return Category.create(data);
}

async function updateCategory(id, data) {
  const category = await Category.findByIdAndUpdate(id, data, {
    returnDocument: "after",
    runValidators: true,
  });
  if (!category) {
    throw new AppError(404, "CATEGORY_NOT_FOUND", "Category not found");
  }
  return category;
}

async function deleteCategory(id) {
  const inUse = await Book.countDocuments({ category: id });
  if (inUse > 0) {
    throw new AppError(409, "CATEGORY_IN_USE", "Category still has books");
  }

  const category = await Category.findByIdAndDelete(id);
  if (!category) {
    throw new AppError(404, "CATEGORY_NOT_FOUND", "Category not found");
  }
}

module.exports = { listCategories, createCategory, updateCategory, deleteCategory };