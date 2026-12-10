import { useCallback, useState } from "react";
import type { Api, MonthlyAggregate } from "./api";
import { formatUnits, sum, toUnits } from "./money";
import { useLoad } from "./useLoad";

// One block per month and currency: currencies are never added together.
function groups(items: MonthlyAggregate[]) {
  const out = new Map<string, MonthlyAggregate[]>();
  for (const item of items) {
    const key = `${item.month} ${item.currency}`;
    out.set(key, [...(out.get(key) ?? []), item]);
  }
  return [...out].sort(([a], [b]) => b.localeCompare(a));
}

export function Monthly({ api }: { api: Api }) {
  const [year, setYear] = useState(new Date().getFullYear());
  const { data, error } = useLoad(useCallback(() => api.monthly(year), [api, year]));

  return (
    <section>
      <p className="pager">
        <button onClick={() => setYear(year - 1)}>←</button>
        <strong>{year}</strong>
        <button onClick={() => setYear(year + 1)}>→</button>
      </p>
      {error && <p className="error">{error}</p>}
      {data && data.items.length === 0 && <p>No transactions in {year}.</p>}
      {groups(data?.items ?? []).map(([key, rows]) => {
        const spending = rows.filter((r) => r.direction === "debit");
        const income = rows.filter((r) => r.direction === "credit");
        const total = sum(spending.map((r) => r.total));
        return (
          <article key={key}>
            <h2>{key}</h2>
            <p>
              Spent {formatUnits(total)} · Received {formatUnits(sum(income.map((r) => r.total)))}
            </p>
            {spending
              .sort((a, b) => Number(toUnits(b.total) - toUnits(a.total)))
              .map((r) => (
                <div className="bar" key={r.category ?? ""}>
                  <span>{r.category ?? "Uncategorized"}</span>
                  <meter min={0} max={Number(total) || 1} value={Number(toUnits(r.total))} />
                  <span className="amount">{formatUnits(toUnits(r.total))}</span>
                </div>
              ))}
          </article>
        );
      })}
    </section>
  );
}
