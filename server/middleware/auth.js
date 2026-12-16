// middleware/auth.js
import { verifyJwt } from "../helpers/jwt.js";

export async function verifyToken(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).send({ error: "Not logged in" });
  }

 
  try {
    req.user = await verifyJwt(token); // { id, role }
    
     if (!req.user.id || !req.user.role) {
        return res.status(401).send({ error: "Invalid token" });
    }
    next();
  } catch(err) {
    
    return res.status(401).send({ error: "Invalid or expired token" });
  }
}


export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).send({ error: "Not logged in" });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).send({ error: "Not allowed" });
    }
    next();
  };
}