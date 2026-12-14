// Usage (from server/): node scripts/socketTest.js [token] [orderId]
// Needs:  npm i -D socket.io-client
import { io } from "socket.io-client";

const [, , token, orderId] = process.argv;
const url = process.env.SOCKET_URL || "http://localhost:5000";
const socket = io(url, { auth: token ? { token } : {} });

socket.on("connect", () => {
  console.log("connected", socket.id);
  if (orderId) {
    socket.emit("track-order", Number(orderId), (res) =>
      console.log("track-order:", res)
    );
  }
});
socket.on("connect_error", (e) => console.log("refused:", e.message));

for (const ev of ["new-order", "status-update", "order-ready",
                  "order-taken", "low-stock", "rider-moved"]) {
  socket.on(ev, (data) => console.log("EVENT", ev, data));
}