import { useCallback, useState } from "react";
import { ApiError, type Api } from "./api";
import { message, useLoad } from "./useLoad";

export function ConnectionBar({ api }: { api: Api }) {
  const { data, error } = useLoad(useCallback(() => api.connection(), [api]));
  const [note, setNote] = useState("");

  async function reconnect() {
    try {
      const { url } = await api.startConnection();
      if (!url.startsWith("https://")) throw new Error("Unexpected bank address.");
      location.assign(url);
    } catch (e) {
      setNote(message(e));
    }
  }

  async function refresh() {
    try {
      await api.refresh();
      setNote("Asked the bank. Reload in a minute to see new transactions.");
    } catch (e) {
      const soon = e instanceof ApiError && e.status === 429;
      setNote(soon ? "Refreshed recently. Try again in 15 minutes." : message(e));
    }
  }

  return (
    <section className={data?.expiring_soon ? "connection warn" : "connection"}>
      <span>
        {error ??
          (!data
            ? "Checking the bank connection…"
            : data.status === "active"
              ? `Bank connected, ${data.days_left} days left.`
              : `Bank connection ${data.status}. Reconnect to keep importing.`)}
      </span>
      <button onClick={() => void refresh()} disabled={data?.status !== "active"}>
        Refresh
      </button>
      <button onClick={() => void reconnect()}>{data?.status === "active" ? "Renew" : "Reconnect"}</button>
      {note && <span role="status">{note}</span>}
    </section>
  );
}
