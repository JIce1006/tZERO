export async function DELETE(request: NextRequest) {
  try {
    const userId = await getAuthUserId(request)
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const url = new URL(request.url)
    const orderId = url.searchParams.get('orderId')
    if (!orderId) {
      return NextResponse.json({ error: 'Missing orderId' }, { status: 400 })
    }

    // Fetch order and validate ownership and status
    const order = db.prepare('SELECT * FROM trading_orders WHERE id = ? AND user_id = ?').get(orderId, userId) as any
    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    }
    if (['Cancelled', 'Completed', 'Filled'].includes(order.status)) {
      return NextResponse.json({ error: 'Order cannot be cancelled' }, { status: 400 })
    }

    // Update order status to Cancelled
    db.prepare('UPDATE trading_orders SET status = ?, updated_at = datetime(\'now\') WHERE id = ?').run('Cancelled', orderId)

    return NextResponse.json({ success: true, orderId })
  } catch (error: any) {
    console.error('Error cancelling order:', error)
    return NextResponse.json({ error: error?.message || 'Failed to cancel order' }, { status: 500 })
  }
}
import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { getAuthUserId } from '@/lib/auth'
import { matchOrder } from '@/lib/matchingEngine'
import db from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthUserId(request)
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await request.json()
    const { symbol, side, quantity, price, timeInForce } = body
    if (!symbol || !side || !quantity || !price) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const qty = Number(quantity)
    const prc = Number(price)
    if (qty <= 0 || prc <= 0) {
      return NextResponse.json({ error: 'Quantity and price must be positive' }, { status: 400 })
    }

    // Validate balance (buy orders) or shares (sell orders)
    if (side === 'buy') {
      const balance = db.prepare('SELECT cash_balance FROM trading_balances WHERE user_id = ?').get(userId) as any
      const required = qty * prc
      if (!balance || balance.cash_balance < required) {
        return NextResponse.json(
          { error: `Insufficient funds. Need $${required.toFixed(2)}, have $${balance?.cash_balance?.toFixed(2) || '0.00'}` },
          { status: 402 }
        )
      }
    } else {
      const holding = db.prepare('SELECT shares FROM trading_holdings WHERE user_id = ? AND symbol = ?').get(userId, String(symbol)) as any
      if (!holding || holding.shares < qty) {
        return NextResponse.json(
          { error: `Insufficient shares. Need ${qty}, have ${holding?.shares || 0}` },
          { status: 400 }
        )
      }
    }

    const orderId = crypto.randomUUID()
    const result = matchOrder(orderId, userId, String(symbol), side === 'sell' ? 'sell' : 'buy', qty, prc, String(timeInForce || 'day'))

    return NextResponse.json({ orderId: result.orderId, status: result.status, remaining: result.remaining })
  } catch (error: any) {
    console.error('Error placing order:', error)
    return NextResponse.json({ error: error?.message || 'Failed to place order' }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    const userId = await getAuthUserId(request)
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const url = new URL(request.url)
    const status = url.searchParams.get('status')
    const symbol = url.searchParams.get('symbol')
    const page = Math.max(1, parseInt(url.searchParams.get('page') || '1'))
    const limit = Math.min(100, parseInt(url.searchParams.get('limit') || '50'))
    const offset = (page - 1) * limit

    let query = 'SELECT * FROM trading_orders WHERE user_id = ?'
    const params: any[] = [userId]
    if (status) {
      query += ' AND status = ?'
      params.push(status)
    }
    if (symbol) {
      query += ' AND symbol = ?'
      params.push(symbol)
    }
    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?'
    params.push(limit, offset)

    const orders = db.prepare(query).all(...params) as any[]
    const countResult = db.prepare(
      `SELECT COUNT(*) as count FROM trading_orders WHERE user_id = ?${status ? ' AND status = ?' : ''}${symbol ? ' AND symbol = ?' : ''}`
    ).get(...params.slice(0, params.length - 2)) as any

    return NextResponse.json({
      orders,
      pagination: { page, limit, total: countResult.count, pages: Math.ceil(countResult.count / limit) },
    })
  } catch (error: any) {
    console.error('Error fetching orders:', error)
    return NextResponse.json({ error: error?.message || 'Failed to fetch orders' }, { status: 500 })
  }
}
