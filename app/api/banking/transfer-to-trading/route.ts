import { NextRequest, NextResponse } from 'next/server'
import { getAuthUserId } from '@/lib/auth'
import db from '@/lib/db'

export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthUserId(request)
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { amount } = await request.json()
    const numericAmount = Number(amount)
    if (!numericAmount || numericAmount <= 0) {
      return NextResponse.json({ error: 'Invalid transfer amount.' }, { status: 400 })
    }

    // Get banking cash balance (fix: use single quotes for string literals)
    const bankingRow = db.prepare("SELECT COALESCE(SUM(CASE WHEN direction = 'DEPOSIT' AND status = 'COMPLETED' THEN amount WHEN direction = 'WITHDRAWAL' AND status = 'COMPLETED' THEN -amount ELSE 0 END), 0) as balance FROM payments WHERE user_id = ?").get(userId) as any
    const bankingBalance = bankingRow?.balance ?? 0
    if (bankingBalance < numericAmount) {
      return NextResponse.json({ error: 'Insufficient banking balance.' }, { status: 400 })
    }

    // Deduct from banking (simulate withdrawal)
    db.prepare("INSERT INTO payments (id, user_id, payment_method_id, type, amount, direction, status, currency, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))")
      .run(
        require('crypto').randomUUID(),
        userId,
        null, // payment_method_id
        'ACH', // type
        numericAmount,
        'WITHDRAWAL',
        'COMPLETED',
        'USD'
      )

    // Add to trading balance
    let trading = db.prepare('SELECT * FROM trading_balances WHERE user_id = ?').get(userId)
    if (!trading) {
      const id = require('crypto').randomUUID()
      db.prepare("INSERT INTO trading_balances (id, user_id, cash_balance, created_at, updated_at) VALUES (?, ?, ?, datetime('now'), datetime('now'))").run(id, userId, 0)
      trading = { id, user_id: userId, cash_balance: 0 }
    }
    db.prepare("UPDATE trading_balances SET cash_balance = cash_balance + ?, updated_at = datetime('now') WHERE user_id = ?").run(numericAmount, userId)

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Error transferring to trading:', error)
    return NextResponse.json({ error: error?.message || 'Failed to transfer' }, { status: 500 })
  }
}
