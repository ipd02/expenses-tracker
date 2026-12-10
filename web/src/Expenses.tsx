import { useCallback, useState } from "react";
import type { Api, Expense } from "./api";
import { message, useLoad } from "./useLoad";

const PAGE = 100;

export function Expenses({ api }: { api: Api }) {
  const [filters, setFilters] = useState({ from: "", to: "", category: "", direction: "", uncategorized: false });
  const [offset, setOffset] = useState(0);
  const [saveError, setSaveError] = useState("");

  const load = useCallback(() => {
    const params: Record<string, string> = { limit: String(PAGE), offset: String(offset) };
    if (filters.from) params.from = filters.from;
    if (filters.to) params.to = filters.to;
    if (filters.category) params.category = filters.category;
    if (filters.direction) params.direction = filters.direction;
    if (filters.uncategorized) params.uncategorized = "true";
    return api.expenses(params);
  }, [api, filters, offset]);
  const { data, error, reload } = useLoad(load);

  const set = (patch: Partial<typeof filters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setOffset(0);
  };

  async function save(expense: Expense, value: string) {
    const category = value.trim() || null;
    if (category === expense.category) return;
    try {
      await api.setCategory(expense.id, category);
      setSaveError("");
      reload();
    } catch (e) {
      setSaveError(message(e));
    }
  }

  const categories = [...new Set(data?.items.flatMap((e) => (e.category ? [e.category] : [])))].sort();

  return (
    <section>
      <form className="filters" onSubmit={(e) => e.preventDefault()}>
        <label>
          From <input type="date" value={filters.from} onChange={(e) => set({ from: e.target.value })} />
        </label>
        <label>
          To <input type="date" value={filters.to} onChange={(e) => set({ to: e.target.value })} />
        </label>
        <label>
          Category{" "}
          <input value={filters.category} maxLength={64} onChange={(e) => set({ category: e.target.value })} />
        </label>
        <label>
          Type{" "}
          <select value={filters.direction} onChange={(e) => set({ direction: e.target.value })}>
            <option value="">All</option>
            <option value="debit">Spending</option>
            <option value="credit">Income</option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={filters.uncategorized}
            onChange={(e) => set({ uncategorized: e.target.checked })}
          />{" "}
          Uncategorized only
        </label>
      </form>

      {(error ?? saveError) && <p className="error">{error ?? saveError}</p>}
      {!data ? (
        !error && <p>Loading…</p>
      ) : data.items.length === 0 ? (
        <p>No transactions match. Without dates, only the last 12 months are shown.</p>
      ) : (
        <>
          <datalist id="categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Who</th>
                <th>Category</th>
                <th className="amount">Amount</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((e) => (
                <tr key={e.id}>
                  <td>{e.booking_date}</td>
                  <td title={e.description}>{e.counterparty}</td>
                  <td>
                    <input
                      key={e.category ?? ""}
                      aria-label={`Category for ${e.counterparty}`}
                      list="categories"
                      maxLength={64}
                      defaultValue={e.category ?? ""}
                      onBlur={(ev) => void save(e, ev.target.value)}
                      onKeyDown={(ev) => ev.key === "Enter" && ev.currentTarget.blur()}
                    />
                  </td>
                  <td className={`amount ${e.direction}`}>
                    {e.direction === "debit" ? "−" : "+"}
                    {e.amount} {e.currency}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="pager">
            <button disabled={offset === 0} onClick={() => setOffset(offset - PAGE)}>
              Newer
            </button>
            <span>
              {offset + 1}–{offset + data.items.length} of {data.total}
            </span>
            <button disabled={offset + PAGE >= data.total} onClick={() => setOffset(offset + PAGE)}>
              Older
            </button>
          </p>
        </>
      )}
    </section>
  );
}
