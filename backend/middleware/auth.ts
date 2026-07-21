import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET ?? "dev-secret"

export interface AuthRequest extends Request{
    user ?: { id : number };
}

export function authMiddleware(req : AuthRequest, res : Response, next : NextFunction){
    const header = req.headers.authorization;

    if(!header || !header.startsWith("Bearer ")){
        res.status(401).json({ error: "missing token" });
        return;
    }

    const token = header.slice(7);

    try{
        const payload = jwt.verify(token, JWT_SECRET) as { userId : number };
        req.user = { id: payload.userId };
        next();
        // yahan - next is an Express concept. When middleware is done with its job, it calls next() to pass control to the next handler in the chain.
    }catch{
        res.status(401).json({ error: "invalid token" });
    }
}
