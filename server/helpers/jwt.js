import jwt from 'jsonwebtoken'

export async function createToken(payload) {
    try
    {
        const token = jwt.sign(payload,process.env.JWT_KEY);
        return token;
    }
    catch(err)
    {
        throw new Error(err);
    } 
    
}

export async function verifyJwt(token) {
    try
    {
        const decoded = jwt.verify(token,process.env.JWT_KEY);
        return decoded
    }
    catch(err)
    {
        throw new Error(err);
    } 
}

