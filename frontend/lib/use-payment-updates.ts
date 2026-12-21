"use client";

import { useEffect, useState } from "react";

// A socket message only signals a change. Fetch the authoritative payment
// through the existing owner-scoped API before displaying a receipt.
export function usePaymentUpdates(
  provider: "bakong" | "stripe",
  id: string,
  enabled: boolean,
  refresh: () => Promise<void>,
) {
  const [connected, setConnected] = useState("");
  const path = `/api/v1/updates/${provider}/${encodeURIComponent(id)}`;
  useEffect(() => {
    if (!enabled || !window.WebSocket) return;
    const url = new URL(path, window.location.href);
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    let socket: WebSocket;
    try { socket = new WebSocket(url); } catch { return; }
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    function stop() {
      if (!active) return;
      active = false;
      clearTimeout(timer);
      setConnected("");
      socket.close();
    }
    timer = setTimeout(stop, 4000);
    socket.onerror = socket.onclose = stop;
    socket.onmessage = (event) => {
      if (!active) return;
      clearTimeout(timer);
      try {
        if (JSON.parse(event.data).status !== "PENDING") {
          socket.onclose = socket.onerror = null;
          void refresh().catch(() => { /* Resume HTTP polling on failure. */ }).finally(stop);
          return;
        }
      } catch { stop(); return; }
      setConnected(path);
      timer = setTimeout(stop, 20000);
    };
    return stop;
  }, [enabled, path, refresh]);
  return enabled && connected === path;
}
