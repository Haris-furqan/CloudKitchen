import jwt from 'jsonwebtoken'
export async function createToken(payload) {
    try
    {
        const token = jwt.sign(payload,process.env.JWT_KEY,{expiresIn:process.env.JWT_EXPIRES_IN ||'1d'});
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
        const decoded = await jwt.verify(token,process.env.JWT_KEY);
        return decoded
    }
    catch(err)
    {
        throw new Error(err);
    } 
}

