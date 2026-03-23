import { NextRequest, NextResponse } from 'next/server'
import { getAuthUserId } from '@/lib/auth'
import db from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const userId = await getAuthUserId(request)
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const url = new URL(request.url)
    const symbol = url.searchParams.get('symbol')
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1'))
    const limit = Math.min(100, parseInt(url.searchParams.get('limit') || '50'))
    const offset = (page - 1) * limit

    // Get trades where user is either buyer or seller
    let query = `
      SELECT t.id, t.buy_order_id, t.sell_order_id, t.symbol, t.quantity, t.price, t.created_at
      FROM trading_trades t
      WHERE t.buy_order_id IN (SELECT id FROM trading_orders WHERE user_id = ?)
         OR t.sell_order_id IN (SELECT id FROM trading_orders WHERE user_id = ?)
    `
    const params: any[] = [userId, userId]

    if (symbol) {
      query += ' AND t.symbol = ?'
      params.push(symbol)
    }

    query += ' ORDER BY t.created_at DESC LIMIT ? OFFSET ?'
    params.push(limit, offset)

    const trades = db.prepare(query).all(...params) as any[]

    // Get total count
    let countQuery = `
      SELECT COUNT(*) as count FROM trading_trades t
      WHERE t.buy_order_id IN (SELECT id FROM trading_orders WHERE user_id = ?)
         OR t.sell_order_id IN (SELECT id FROM trading_orders WHERE user_id = ?)
    `
    const countParams: any[] = [userId, userId]
    if (symbol) {
      countQuery += ' AND t.symbol = ?'
      countParams.push(symbol)
    }

    const countResult = db.prepare(countQuery).get(...countParams) as any

    // Enrich trades with side info for user
    const enrichedTrades = trades.map((t: any) => {
      const buyOrder = db.prepare('SELECT user_id FROM trading_orders WHERE id = ?').get(t.buy_order_id) as any
      const isBuyer = buyOrder?.user_id === userId
      return {
        ...t,
        userSide: isBuyer ? 'buy' : 'sell',
      }
    })

    return NextResponse.json({
      trades: enrichedTrades,
      pagination: { page, limit, total: countResult.count, pages: Math.ceil(countResult.count / limit) },
    })
  } catch (error: any) {
    console.error('Error fetching trades:', error)
    return NextResponse.json({ error: error?.message || 'Failed to fetch trades' }, { status: 500 })
  }
}
