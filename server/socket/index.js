import { Server } from "socket.io";
import pool from "../config/db.js";
import { verifyJwt } from "../helpers/jwt.js";
import { registerRiderHandlers } from "./handlers/riderSocket.js";

let io;

// Call once from index.js with the HTTP server (not the Express app).
export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: process.env.CLIENT_URL },
  });

  // Runs once per connection: only logged-in users get in.
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Not logged in"));

      const user = await verifyJwt(token);
      if (!user?.id || !user?.role) return next(new Error("Invalid token"));

      socket.user = { id: user.id, role: user.role };
      next();
    } catch {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", (socket) => {
    const { id, role } = socket.user;

    // Rooms by role. Customers join order rooms later with "track-order".
    if (role === "staff") socket.join("kitchen");
    if (role === "rider") socket.join("riders");
    console.log(`socket connected: user ${id} (${role})`);

    // Client asks to watch one order. Only its customer, any staff,
    // or the assigned rider may join.
    socket.on("track-order", async (orderId, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      try {
        const oid = Number(orderId);
        if (!Number.isInteger(oid) || oid <= 0) {
          return reply({ ok: false, error: "Invalid order id" });
        }

        const { rows } = await pool.query(
          "SELECT customer_id, rider_id FROM orders WHERE id = $1",
          [oid]
        );
        if (rows.length === 0) return reply({ ok: false, error: "Order not found" });

        const order = rows[0];
        const allowed =
          role === "staff" ||
          (role === "customer" && order.customer_id === id) ||
          (role === "rider" && order.rider_id === id);
        if (!allowed) return reply({ ok: false, error: "Not allowed" });

        socket.join(`order-${oid}`);
        reply({ ok: true });
      } catch (err) {
        console.error("track-order failed:", err);
        reply({ ok: false, error: "Server error" });
      }
    });

    registerRiderHandlers(io, socket); // Ashir's file

    socket.on("disconnect", () => {
      console.log(`socket disconnected: user ${id} (${role})`);
    });
  });

  return io;
}

export const getIo = () => io;