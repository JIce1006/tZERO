import { NextRequest, NextResponse } from 'next/server'
import { getAuthUserId } from '@/lib/auth'
import db from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const userId = await getAuthUserId(request)
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    let balance = db.prepare('SELECT * FROM trading_balances WHERE user_id = ?').get(userId) as any
    
    // If no balance row exists, create one with $0
    if (!balance) {
      const id = require('crypto').randomUUID()
      db.prepare(
        'INSERT INTO trading_balances (id, user_id, cash_balance, created_at, updated_at) VALUES (?, ?, ?, datetime("now"), datetime("now"))'
      ).run(id, userId, 0)
      balance = { id, user_id: userId, cash_balance: 0 }
    }

    return NextResponse.json({ balance })
  } catch (error: any) {
    console.error('Error fetching balance:', error)
    return NextResponse.json({ error: error?.message || 'Failed to fetch balance' }, { status: 500 })
  }
}
