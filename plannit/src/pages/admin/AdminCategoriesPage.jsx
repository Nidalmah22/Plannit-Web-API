import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import { useAppData } from "../../context/AppDataContext";
import AdminLayout from "../../components/admin/AdminLayout";
import ConfirmDialog from "../../components/events/ConfirmDialog";
import {
  AdminAsync,
  Badge,
  CountGrid,
  EmptyState,
  InfoRow,
  RefreshButton,
  cardClass,
  useAdminLoad,
} from "../../components/admin/AdminUi";
import { adminApi } from "../../services/adminApi";
import { adminText } from "../../i18n/adminMessages";
import { getManageError, manageText } from "../../i18n/adminManageMessages";
import { formatShortDate } from "../../utils/money";
import { STATUS_BADGE } from "./AdminListingsPage";

const ACTIVE_BADGE = "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300";
const INACTIVE_BADGE = "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-purple-200";

// /admin/categories — activate / deactivate marketplace categories (never created or deleted)
export default function AdminCategoriesPage() {
  const { language } = useLanguage();
  const text = manageText(language);
  const { pushToast } = useAppData();
  const fetchCategories = useCallback(() => adminApi.listCategories().then((d) => d.categories), []);
  const load = useAdminLoad(fetchCategories, [fetchCategories]);

  const [openId, setOpenId] = useState(null); // category whose details are shown
  const [details, setDetails] = useState({}); // id -> { state, data, error }
  const [confirm, setConfirm] = useState(null); // { category, isActive }
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);

  const loadDetails = useCallback(async (id) => {
    setDetails((prev) => ({ ...prev, [id]: { ...prev[id], state: "loading" } }));
    try {
      const { category } = await adminApi.getCategory(id);
      setDetails((prev) => ({ ...prev, [id]: { state: "ready", data: category } }));
      return category;
    } catch (error) {
      setDetails((prev) => ({ ...prev, [id]: { state: "error", error } }));
      return null;
    }
  }, []);

  const toggleDetails = (id) => {
    if (openId === id) {
      setOpenId(null);
      return;
    }
    setOpenId(id);
    loadDetails(id);
  };

  const requestChange = async (category, isActive) => {
    setActionError(null);
    if (!isActive) {
      // Check what depends on the category first; show the blockers instead of a dialog
      setOpenId(category.id);
      const fresh = await loadDetails(category.id);
      if (!fresh || !fresh.deactivation.allowed) return;
    }
    setConfirm({ category, isActive });
  };

  const applyChange = async () => {
    if (!confirm || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      const { category } = await adminApi.setCategoryActive(confirm.category.id, confirm.isActive);
      setDetails((prev) => ({ ...prev, [category.id]: { state: "ready", data: category } }));
      load.setData((prev) => prev?.map((c) => (c.id === category.id ? { ...c, isActive: category.isActive } : c)));
      setConfirm(null);
      pushToast(category.isActive ? text.activatedToast : text.deactivatedToast, "success");
    } catch (error) {
      const { kind } = getManageError(error, language);
      if (kind === "blocked" || kind === "notFound") {
        setConfirm(null);
        setOpenId(confirm.category.id);
        loadDetails(confirm.category.id);
        load.reload({ silent: true });
      }
      setActionError(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminLayout
      title={text.categoriesTitle}
      subtitle={text.categoriesSubtitle}
      actions={<RefreshButton onClick={() => load.reload()} busy={load.state === "loading"} language={language} />}
    >
      {actionError && !confirm && (
        <p role="alert" className="mb-4 text-xs font-semibold rounded-xl px-3.5 py-2.5 bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
          {getManageError(actionError, language).message}
        </p>
      )}
      <AdminAsync load={load} language={language} rows={5} height="h-16">
        {(categories) =>
          categories.length === 0 ? (
            <EmptyState message={text.noResults} />
          ) : (
            <ul className="space-y-2.5">
              {categories.map((c) => (
                <li key={c.id} className={`${cardClass} p-4`} data-category-id={c.id}>
                  <CategoryRow
                    category={c}
                    language={language}
                    open={openId === c.id}
                    detail={details[c.id]}
                    onToggle={() => toggleDetails(c.id)}
                    onRetry={() => loadDetails(c.id)}
                    onChange={(isActive) => requestChange(c, isActive)}
                  />
                </li>
              ))}
            </ul>
          )
        }
      </AdminAsync>

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.isActive ? text.activateTitle : text.deactivateTitle}
        description={confirm?.isActive ? text.activateBody : text.deactivateBody}
        confirmLabel={confirm?.isActive ? text.activate : text.deactivate}
        cancelLabel={text.cancel}
        busyLabel={text.loading}
        isBusy={busy}
        error={confirm && actionError ? getManageError(actionError, language).message : ""}
        onConfirm={applyChange}
        onCancel={() => {
          if (busy) return;
          setConfirm(null);
          setActionError(null);
        }}
      />
    </AdminLayout>
  );
}

function CategoryRow({ category: c, language, open, detail, onToggle, onRetry, onChange }) {
  const text = manageText(language);
  const review = adminText(language);
  const name = language === "ar" ? c.nameAr || c.nameEn : c.nameEn || c.nameAr;
  const data = detail?.data;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p dir="auto" className="text-sm font-extrabold text-gray-900 dark:text-white">{name}</p>
            <Badge className={c.isActive ? ACTIVE_BADGE : INACTIVE_BADGE}>{c.isActive ? text.active : text.inactive}</Badge>
          </div>
          <p className="text-[11px] text-gray-500 dark:text-purple-300/70 mt-0.5">
            {c.slug} · {text.listings}: {c.listings.total}
            {c.listings.APPROVED > 0 ? ` · ${review.tabs.APPROVED}: ${c.listings.APPROVED}` : ""}
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-gray-600 dark:text-purple-200 bg-gray-50 dark:bg-white/5"
          >
            {open ? text.hideDetails : text.details}
          </button>
          <button
            type="button"
            onClick={() => onChange(!c.isActive)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
              c.isActive
                ? "border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-300"
                : "bg-emerald-600 hover:bg-emerald-700 text-white"
            }`}
          >
            {c.isActive ? text.deactivate : text.activate}
          </button>
        </div>
      </div>

      {open && (
        <div className="mt-4 pt-4 border-t border-gray-100 dark:border-purple-500/15 space-y-3">
          {detail?.state === "loading" && !data && (
            <div role="status" aria-label={text.loading} className="h-16 rounded-xl bg-gray-50 dark:bg-white/5 animate-pulse" />
          )}
          {detail?.state === "error" && (
            <div className="text-xs text-red-500 dark:text-rose-400 space-x-2 rtl:space-x-reverse">
              <span role="alert">{getManageError(detail.error, language).message}</span>
              <button type="button" onClick={onRetry} className="font-bold underline">
                {text.retry}
              </button>
            </div>
          )}
          {data && (
            <>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
                <InfoRow label={text.slug}>{data.slug}</InfoRow>
                <InfoRow label={text.order}>{data.sortOrder}</InfoRow>
                <InfoRow label="English">{data.nameEn}</InfoRow>
                <InfoRow label="العربية">{data.nameAr}</InfoRow>
                <InfoRow label={text.lastUpdated}>{formatShortDate(data.updatedAt, language)}</InfoRow>
              </dl>
              <CountGrid
                items={["PENDING", "APPROVED", "REJECTED", "DRAFT"].map((s) => ({
                  key: s,
                  label: review.tabs[s],
                  value: data.listings[s],
                  className: STATUS_BADGE[s],
                }))}
              />
              {data.listings.total > 0 && (
                <Link to={`/admin/listings?status=ALL&categoryId=${data.id}`} className="text-xs font-bold text-[#8c3ddd] dark:text-fuchsia-300 underline">
                  {text.openInListings}
                </Link>
              )}
              {data.isActive &&
                (data.deactivation.allowed ? (
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">{text.canDeactivate}</p>
                ) : (
                  <div role="alert" className="rounded-xl px-3.5 py-3 bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200 text-xs">
                    <p className="font-bold">{text.blockedHeading}</p>
                    <ul className="list-disc ps-5 mt-1 space-y-0.5">
                      {Object.entries(data.deactivation.blockers)
                        .filter(([, n]) => n > 0)
                        .map(([key, n]) => (
                          <li key={key}>{text.blockers[key](n)}</li>
                        ))}
                    </ul>
                  </div>
                ))}
            </>
          )}
        </div>
      )}
    </>
  );
}
