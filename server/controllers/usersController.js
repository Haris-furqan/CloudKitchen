import pool from "../config/db.js"
import bcrypt from 'bcrypt'
import {verifyJwt,createToken} from '../helpers/jwt.js'
import { cleanPhone, isValidPhone } from "../helpers/cleanPhone.js";


export async function registerUser(req,res,next)
{
    const {name,password,role} = req.body;

    const phone = cleanPhone(req.body.phone);
    if (!isValidPhone(phone)) 
    {
        return res.status(400).send({ error: "Enter a valid phone number like 03001234567" });  
    }

    if(role!=='customer' && role!=='rider')
    {
        return res.status(400).send({error:"Role canot be outside of 'rider' or 'customer'"});
    }

    if(!name || !phone || !password || !role)
    {
        return res.status(400).send({error:"Incomplete data"});
    }

    const password_hash = await bcrypt.hash(password,10);
    try
    {
        const values = [name,phone,password_hash,role]
        const result = await pool.query('INSERT INTO USERS(name,phone,password_hash,role) VALUES($1,$2,$3,$4) RETURNING id',values);
        return res.status(201).send({message:"User Successfully registered ",id:result.rows[0].id})
    }

    catch(err)
    {
        if(err.code==='23505')
        {
            return res.status(409).send({error:"A user of this phone number already exists"})
        }
        if (err.code === "23514") 
        {
            return res.status(400).send({ error: "Invalid data" });
        }
        next(err);
    }
}

export async function getProfile(req,res,next)
{
    // Await it: an unhandled rejection here would stop the whole server.
    let id;
    try
    {
        ({id} = await verifyJwt(req.body?.token));
    }
    catch
    {
        return res.status(401).send({error:"Invalid or expired token"})
    }

    try
    {
        const result = await pool.query("SELECT phone,name,role FROM users WHERE id=$1",[id]);
        if(result.rowCount===0)
        {
            return res.status(404).send({message:"User Not found"})
        }
        res.status(200).send({message:"User Profile found",user:result.rows[0]})
    }
    catch(err)
    {
        next(err);
    }


}

export async function login(req,res,next)
{
    const {password} = req.body;
    const phone = cleanPhone(req.body.phone);
    if(!phone || !password)
    {
        return res.status(400).send({error:"Invalid Form Data"})
    }

    if (!isValidPhone(phone)) 
    {
        return res.status(400).send({ error: "Enter a valid phone number like 03001234567" });  
    }
    try
    {
        const userResult = await pool.query("SELECT * FROM users WHERE phone=$1",[phone]);
        if(userResult.rowCount===0)
        {
            return res.status(404).send({error:"No user exists with this phone number"})
        }   
        const isPasswordCorrect = await bcrypt.compare(password,userResult.rows[0].password_hash);
        if(!isPasswordCorrect)
        {
            return res.status(401).send({error:"User UnAuthorized"});
        }
        try
        {
            const {id,role} = userResult.rows[0];
            const jwtToken = await  createToken({id,role});
            return res.status(200).send({token:jwtToken,message:"Token Generated Successfully"});
        }
        catch(err)
        {
            console.log(err)
            return res.status(500).send({error:"Could not generate token"})
        }
    }
    catch(err)
    {
        next(err);
    }
}

export async function me(req,res,next)
{
    try
    {
        const result = await pool.query(
        "SELECT id, name, phone, role FROM users WHERE id = $1",
        [req.user.id]);
        
        if(result.rowCount === 0)
            {
                return res.status(401).send({error:"User Not found"})
            }
            
            res.status(200).send({user:result.rows[0]})
    }
    catch(err)
    {
        next(err)
    }
}