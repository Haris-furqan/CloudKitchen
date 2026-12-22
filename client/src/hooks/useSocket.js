import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
// If Ahsan's hook is named differently, change this one import and the next line.
import { useAuth } from "../context/AuthContext";

// One shared connection for the whole app. A new one is made only when the token changes.
let socket = null;
let socketToken = null;

function connect(token) {
  if (socket && socketToken === token) return socket;
  if (socket) socket.disconnect();
  socketToken = token;
  socket = io(import.meta.env.VITE_API_URL || "http://localhost:5000", { auth: { token } });
  return socket;
}

function disconnect() {
  if (socket) socket.disconnect();
  socket = null;
  socketToken = null;
}

// Returns the connected socket, or null while logged out / not ready yet.
export function useSocket() {
  const { token } = useAuth ();
  const [sock, setSock] = useState(null);

  useEffect(() => {
    if (!token) {
      disconnect();
      setSock(null);
      return;
    }
    setSock(connect(token));
  }, [token]);

  return sock;
}

// Listen to one server event for as long as the page is open.
export function useSocketEvent(event, handler) {
  const socket = useSocket();
  const saved = useRef(handler);
  saved.current = handler;

  useEffect(() => {
    if (!socket) return undefined;
    const fn = (...args) => saved.current(...args);
    socket.on(event, fn);
    return () => socket.off(event, fn);
  }, [socket, event]);
}

// Run something after the connection comes back (reload data from the API).
export function useSocketReconnect(callback) {
  const socket = useSocket();
  const saved = useRef(callback);
  saved.current = callback;

  useEffect(() => {
    if (!socket) return undefined;
    const fn = () => saved.current();
    socket.io.on("reconnect", fn);
    return () => socket.io.off("reconnect", fn);
  }, [socket]);
}