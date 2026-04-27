import type { VercelRequest, VercelResponse } from '@vercel/node'
import { Redis } from '@upstash/redis'

const SECRET = process.env.POSTURE_SECRET || ''
const redis = new Redis({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '',
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || ''
})

const MAX_NAME = 40
const MAX_MSG = 200

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'method_not_allowed' })
    return
  }

  const body = (req.body && typeof req.body === 'object') ? req.body : {}
  const { from, to, msg, secret } = body as Record<string, unknown>

  if (!SECRET || secret !== SECRET) {
    res.status(401).json({ error: 'unauthorized' })
    return
  }
  if (typeof from !== 'string' || typeof to !== 'string' || typeof msg !== 'string') {
    res.status(400).json({ error: 'bad_fields' })
    return
  }
  if (!from.trim() || !to.trim() || !msg.trim()) {
    res.status(400).json({ error: 'empty_fields' })
    return
  }
  if (from.length > MAX_NAME || to.length > MAX_NAME || msg.length > MAX_MSG) {
    res.status(400).json({ error: 'too_long' })
    return
  }

  const ts = Date.now()
  const id = `${ts}-${Math.random().toString(36).slice(2, 8)}`
  const payload = JSON.stringify({ id, from, to, msg, ts })

  try {
    await redis.zadd('pings', { score: ts, member: payload })
    await redis.zremrangebyrank('pings', 0, -201)
  } catch (e) {
    res.status(500).json({ error: 'storage_error', detail: String(e).slice(0, 200) })
    return
  }

  res.status(200).json({ ok: true, id, ts })
}
