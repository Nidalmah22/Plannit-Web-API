// src/services/categoriesApi.js
// Marketplace categories from the database (GET /api/categories, public, read-only).

import { apiRequest } from "./http";

export const categoriesApi = {
  // -> { categories: [{ id, slug, nameEn, nameAr, descriptionEn, descriptionAr, sortOrder }] }
  list: () => apiRequest("/categories", { auth: false }),
};
