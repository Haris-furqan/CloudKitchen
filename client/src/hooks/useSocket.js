/* DEV STUB: Haris replaces this file with the real authenticated Socket.IO provider. */
import { createContext, createElement, useContext } from "react";

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  return createElement(SocketContext.Provider, { value: null }, children);
}

export function useSocket() {
  return useContext(SocketContext);
}

export default useSocket;
