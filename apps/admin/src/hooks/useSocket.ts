import { useEffect, useRef } from "react";
import { io, type Socket } from "socket.io-client";
import { API_URL, TOKEN_KEY } from "../lib/api";

type EventMap = Record<string, (payload: any) => void>;

/**
 * Single-purpose Socket.IO hook. Connects to /rt, joins one room of the
 * caller's choice, and registers a flat event handler map. Disconnects on
 * unmount or token change.
 */
export function useSocket(opts: {
  enabled?: boolean;
  subscribe?: { kind: "doubts:class" | "vehicle"; id: string };
  events: EventMap;
}) {
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (opts.enabled === false) return;
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return;

    const socket = io(`${API_URL}/rt`, {
      auth: { token },
      transports: ["websocket"],
      autoConnect: true,
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      if (opts.subscribe) {
        socket.emit("subscribe", opts.subscribe, () => {});
      }
    });

    for (const [event, handler] of Object.entries(opts.events)) {
      socket.on(event, handler);
    }

    return () => { socket.disconnect(); socketRef.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.enabled, opts.subscribe?.kind, opts.subscribe?.id]);

  return socketRef;
}
