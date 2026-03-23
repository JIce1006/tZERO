'use client'

import { useState, useEffect } from 'react'
import { Box, Typography, CircularProgress, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Button } from '@mui/material'
import { useAuth } from '@/contexts/AuthContext'
import api from '@/lib/api'
import { formatCurrency } from '@/lib/investmentUtils'
import CashBalance from './CashBalance'
import styles from './Portfolio.module.css'

export default function Portfolio() {
  const { isAuthenticated } = useAuth()
  const [holdings, setHoldings] = useState<any[]>([])
  const [balance, setBalance] = useState<any>(null)
  const [orders, setOrders] = useState<any[]>([])
  const [trades, setTrades] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!isAuthenticated) return
    setLoading(true)
    Promise.all([
      api.get('/trading/holdings').catch(() => ({ data: { holdings: [] } })),
      api.get('/trading/balances').catch(() => ({ data: { balance: {} } })),
      api.get('/trading/orders?limit=50').catch(() => ({ data: { orders: [] } })),
      api.get('/trading/trades?limit=50').catch(() => ({ data: { trades: [] } })),
    ])
      .then(([holdingsRes, balanceRes, ordersRes, tradesRes]) => {
        setHoldings(holdingsRes.data.holdings || [])
        setBalance(balanceRes.data.balance)
        setOrders(ordersRes.data.orders || [])
        setTrades(tradesRes.data.trades || [])
      })
      .catch((err) => console.error('Error fetching trading data:', err))
      .finally(() => setLoading(false))
  }, [isAuthenticated])

  // Cancel order handler
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null)
  const handleCancelOrder = async (orderId: string) => {
    setCancellingOrderId(orderId)
    try {
      await api.delete(`/trading/orders?orderId=${orderId}`)
      // Refresh orders after cancel
      const ordersRes = await api.get('/trading/orders?limit=50')
      setOrders(ordersRes.data.orders || [])
    } catch (err) {
      // Optionally show error
      console.error('Error cancelling order:', err)
    } finally {
      setCancellingOrderId(null)
    }
  }

  return (
    <Box className={styles.portfolioContainer}>
      <CashBalance />

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress />
        </Box>
      ) : (
        <>

          {orders.filter((o: any) => o.status !== 'Completed' && o.status !== 'Cancelled').length > 0 && (
            <Paper sx={{ width: '100%', p: 3, mb: 3, border: '1px solid rgba(255,255,255,0.1)', borderRadius: 2 }}>
              <Typography sx={{ color: '#fff', fontWeight: 700, mb: 2 }}>Open Orders</Typography>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ color: '#bbb' }}>Symbol</TableCell>
                      <TableCell sx={{ color: '#bbb' }}>Side</TableCell>
                      <TableCell align="right" sx={{ color: '#bbb' }}>Qty</TableCell>
                      <TableCell align="right" sx={{ color: '#bbb' }}>Price</TableCell>
                      <TableCell align="right" sx={{ color: '#bbb' }}>Status</TableCell>
                      <TableCell align="right" sx={{ color: '#bbb' }}></TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {orders.filter((o: any) => o.status !== 'Completed' && o.status !== 'Cancelled').slice(0, 20).map((o: any) => (
                      <TableRow key={o.id}>
                        <TableCell sx={{ color: '#fff' }}>{o.symbol}</TableCell>
                        <TableCell sx={{ color: o.side === 'buy' ? '#8affc1' : '#ff8a80' }}>{o.side}</TableCell>
                        <TableCell align="right" sx={{ color: '#fff' }}>{o.quantity}</TableCell>
                        <TableCell align="right" sx={{ color: '#fff' }}>{formatCurrency(o.price)}</TableCell>
                        <TableCell align="right" sx={{ color: '#888' }}>{o.status}</TableCell>
                        <TableCell align="right">
                          <Button
                            variant="outlined"
                            color="error"
                            size="small"
                            disabled={cancellingOrderId === o.id}
                            onClick={() => handleCancelOrder(o.id)}
                          >
                            {cancellingOrderId === o.id ? 'Cancelling...' : 'Cancel'}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          )}

          {trades.length > 0 && (
            <Paper sx={{ width: '100%', p: 3, border: '1px solid rgba(255,255,255,0.1)', borderRadius: 2 }}>
              <Typography sx={{ color: '#fff', fontWeight: 700, mb: 2 }}>Trade History</Typography>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ color: '#bbb' }}>Symbol</TableCell>
                      <TableCell sx={{ color: '#bbb' }}>Side</TableCell>
                      <TableCell align="right" sx={{ color: '#bbb' }}>Qty</TableCell>
                      <TableCell align="right" sx={{ color: '#bbb' }}>Price</TableCell>
                      <TableCell sx={{ color: '#bbb' }}>Date</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {trades.slice(0, 20).map((t: any) => (
                      <TableRow key={t.id}>
                        <TableCell sx={{ color: '#fff' }}>{t.symbol}</TableCell>
                        <TableCell sx={{ color: t.userSide === 'buy' ? '#8affc1' : '#ff8a80' }}>{t.userSide}</TableCell>
                        <TableCell align="right" sx={{ color: '#fff' }}>{t.quantity}</TableCell>
                        <TableCell align="right" sx={{ color: '#fff' }}>{formatCurrency(t.price)}</TableCell>
                        <TableCell sx={{ color: '#888' }}>{new Date(t.created_at).toLocaleDateString()}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          )}
        </>
      )}
    </Box>
  )
}
