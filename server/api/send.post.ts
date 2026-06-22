import { sendRequest } from '../utils/sender'
import type { SendInput } from '../utils/sender'

export default defineEventHandler(async (event) => {
    const input = await readBody<SendInput>(event)
    if (!input?.url) throw createError({ statusCode: 400, statusMessage: 'url 必填' })
    return sendRequest(input)
})
