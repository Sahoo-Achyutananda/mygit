import { Router } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "../db.js";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET ?? "dev-secret";

// here z it's a schema validation tool. 
// You use it to define the shape and rules of data coming from a request body.
// because u cnanot be blind and trust the data (body) of the request

const registerSchema = z.object({
    username : z.string().min(3),
    email    : z.string().email(), // if not email this will throw an error - yeh check karta hai if it is a string and is also a valid email format
    password : z.string().min(6),
});

/*
without zod we may have to write it liek -

    if(typeof req.body.username !== "string") ...
    if(req.body.username.length < 3) ...
    if(!req.body.email.includes("@")) ...
    // 20 lines of if if if if 

*/

const loginSchema = z.object({
    username : z.string(),
    password : z.string(),
});

router.post("/register", async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if(!parsed.success){
        res.status(400).json({ error: parsed.error.flatten() });
        return;
    }

    const { username, email, password } = parsed.data;
    const passwordHash = await bcrypt.hash(password, 10);

    try{
        const user = await prisma.user.create({
            data: { username, email, passwordHash },
        });
        res.status(201).json({ id: user.id, username: user.username });
    }catch(e : any){
        if(e.code === "P2002"){ // P2002 is a Prisma error code for a unique constraint violation.
            res.status(409).json({ error: "username or email already exists" });
            return;
        }
        throw e;
    }
});

router.post("/login", async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if(!parsed.success){
        res.status(400).json({ error: parsed.error.flatten() });
        return;
    }

    const { username, password } = parsed.data;
    const user = await prisma.user.findUnique({ where: { username } });

    if(!user || !(await bcrypt.compare(password, user.passwordHash))){
        res.status(401).json({ error: "invalid credentials" });
        return;
    }

    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });
    res.json({ token });
});

export default router;
