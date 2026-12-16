/**
 * Money amount field with a fixed currency box.
 *
 * The whole row is forced to dir="ltr" and uses physical classes (text-left, border-l)
 * instead of logical ones (ps/pe/start/end). Digits and the decimal point therefore always
 * read left-to-right, and the currency code always sits in its own box on the right,
 * whatever the page direction (English LTR or Arabic RTL).
 *
 * Props:
 * - id: input id (used by the <label htmlFor> in the form)
 * - value, onChange: controlled input (the raw text the user typed)
 * - currency: currency code shown in the box, e.g. "JOD"
 * - autoFocus: optional
 */
export default function AmountInput({ id, value, onChange, currency, autoFocus = false }) {
  const currencyId = `${id}-currency`;

  return (
    <div
      dir="ltr"
      className="flex items-stretch w-full overflow-hidden rounded-xl bg-gray-50 dark:bg-[#1e1240] border border-gray-200 dark:border-purple-500/25 focus-within:ring-2 focus-within:ring-[#8c3ddd]"
    >
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        dir="ltr"
        value={value}
        onChange={onChange}
        placeholder="0.00"
        autoFocus={autoFocus}
        aria-describedby={currencyId}
        className="flex-1 min-w-0 bg-transparent px-4 py-2.5 text-left text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-purple-300/45 outline-none tabular-nums"
      />
      <span
        id={currencyId}
        className="shrink-0 flex items-center justify-center min-w-[3.5rem] px-3 border-l border-gray-200 dark:border-purple-500/25 bg-gray-100 dark:bg-purple-500/10 text-xs font-bold text-gray-500 dark:text-purple-200/80 select-none"
      >
        {currency}
      </span>
    </div>
  );
}