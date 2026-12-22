import http from "http";
import { initSocket } from "./socket/index.js";
import app from "./app.js";
const PORT=process.env.PORT || 5000;
const server = http.createServer(app);
initSocket(server);
// HOST=127.0.0.1 in production, so only the reverse proxy can reach the API.
server.listen(PORT, process.env.HOST, () => console.log("Server running on " + PORT));