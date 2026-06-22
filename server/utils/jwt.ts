import { SignJWT, jwtVerify } from 'jose'

const encoder = new TextEncoder()

const getKey = () => {
    const config = useRuntimeConfig()
    return encoder.encode(config.jwtSecret)
}

export const signToken = async (payload: Record<string, unknown>) => {
    return new SignJWT(payload)
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuedAt()
        .setExpirationTime('7d')
        .sign(getKey())
}

export const verifyToken = async (token: string) => {
    try {
        const { payload } = await jwtVerify(token, getKey())
        return payload
    } catch {
        return null
    }
}

export const COOKIE_NAME = 'ssapi_auth'
