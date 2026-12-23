import { useCallback, useEffect, useRef, useState } from "react";
import { categoriesApi } from "../../services/categoriesApi";
import { listingsApi } from "../../services/listingsApi";

/**
 * Loads the public marketplace preview from the backend:
 * - active categories (GET /api/categories)
 * - the first page of public listings (GET /api/listings), optionally for one category slug
 * Both endpoints are public; the backend decides what is visible (approved, available,
 * active category, provider not blocked). Nothing here falls back to sample data.
 */
export default function useMarketplacePreview({ categorySlug = null, limit = 9 } = {}) {
  const [categories, setCategories] = useState([]);
  const [categoriesStatus, setCategoriesStatus] = useState("loading"); // loading | ready | error

  const [listings, setListings] = useState([]);
  const [total, setTotal] = useState(0);
  const [listingsStatus, setListingsStatus] = useState("loading"); // loading | ready | error
  const requestRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadCategories = useCallback(async () => {
    setCategoriesStatus("loading");
    try {
      const data = await categoriesApi.list();
      if (!mountedRef.current) return;
      setCategories(Array.isArray(data?.categories) ? data.categories : []);
      setCategoriesStatus("ready");
    } catch {
      if (!mountedRef.current) return;
      setCategories([]);
      setCategoriesStatus("error");
    }
  }, []);

  const loadListings = useCallback(async () => {
    const requestId = ++requestRef.current;
    setListingsStatus("loading");
    try {
      const query = { page: 1, limit };
      if (categorySlug) query.category = categorySlug;
      const { data, meta } = await listingsApi.searchPage(query);
      if (!mountedRef.current || requestId !== requestRef.current) return;
      const rows = Array.isArray(data?.listings) ? data.listings : [];
      setListings(rows);
      setTotal(Number.isFinite(meta?.total) ? meta.total : rows.length);
      setListingsStatus("ready");
    } catch {
      if (!mountedRef.current || requestId !== requestRef.current) return;
      setListings([]);
      setTotal(0);
      setListingsStatus("error");
    }
  }, [categorySlug, limit]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  return {
    categories,
    categoriesStatus,
    reloadCategories: loadCategories,
    listings,
    total,
    listingsStatus,
    reloadListings: loadListings,
  };
}
