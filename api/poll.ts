import type { VercelRequest, VercelResponse } from '@vercel/node'
import { Redis } from '@upstash/redis'

const SECRET = process.env.POSTURE_SECRET || ''
const redis = new Redis({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '',
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || ''
})

type Ping = { id: string; from: string; to: string; msg: string; ts: number }

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'method_not_allowed' })
    return
  }

  const me = String(req.query.me ?? '')
  const secret = String(req.query.secret ?? '')
  const since = parseInt(String(req.query.since ?? '0'), 10) || 0

  if (!SECRET || secret !== SECRET) {
    res.status(401).json({ error: 'unauthorized' })
    return
  }
  if (!me) {
    res.status(400).json({ error: 'missing_me' })
    return
  }

  let raw: unknown
  try {
    raw = await redis.zrange('pings', since + 1, '+inf', { byScore: true })
  } catch (e) {
    res.status(500).json({ error: 'storage_error', detail: String(e).slice(0, 200) })
    return
  }

  const messages: Ping[] = (Array.isArray(raw) ? raw : [])
    .map((s) => {
      try { return typeof s === 'string' ? JSON.parse(s) as Ping : null }
      catch { return null }
    })
    .filter((m): m is Ping => !!m && m.to === me)
    .sort((a, b) => a.ts - b.ts)

  res.status(200).json({ messages, now: Date.now() })
}
