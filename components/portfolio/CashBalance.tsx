'use client'

import { useState, useEffect } from 'react'
import {
  Box,
  List,
  Typography,
  ListItem,
  ListItemText,
  IconButton,
} from '@mui/material'
import {
  ArrowForward,
} from '@mui/icons-material'
import { useAuth } from '@/contexts/AuthContext'
import api from '@/lib/api'
import PortfolioSummaryCard from './PortfolioSummaryCard'
import InvestmentsSection from './InvestmentsSection'
import styles from './CashBalance.module.css'

interface Investment {
  id: string
  amount: number
  payment_status: string
}

export default function CashBalance() {
  const { isAuthenticated } = useAuth()
  const [cashAvailable, setCashAvailable] = useState(0)
  const [bankingBalance, setBankingBalance] = useState(0)
  const [investments, setInvestments] = useState<Investment[]>([])
  const [loading, setLoading] = useState(true)
  const [isPositionsExpanded, setIsPositionsExpanded] = useState(true)
  const [tradingHoldings, setTradingHoldings] = useState<any[]>([])
  const [tradingBalance, setTradingBalance] = useState<any>(null)

  const fetchBalances = async () => {
    try {
      const balanceResponse = await fetch('/api/banking/balance');
      if (balanceResponse.ok) {
        const data = await balanceResponse.json()
        setCashAvailable(Number(data.balance) || 0)
      }
      // Fetch banking deposited balance (sum of completed deposits - withdrawals)
      const bankingRes = await fetch('/api/banking/balance?raw=1');
      if (bankingRes.ok) {
        const data = await bankingRes.json();
        setBankingBalance(Number(data.balance) || 0)
      }
    } catch (error) {
      console.error('Error fetching cash balance:', error)
    }
  }

  const fetchTradingData = async () => {
    if (!isAuthenticated) return
    try {
      const [holdingsRes, balanceRes] = await Promise.all([
        api.get('/trading/holdings').catch(() => ({ data: { holdings: [] } })),
        api.get('/trading/balances').catch(() => ({ data: { balance: {} } })),
      ])
      setTradingHoldings(holdingsRes.data.holdings || [])
      setTradingBalance(balanceRes.data.balance)
    } catch (error) {
      console.error('Error fetching trading data:', error)
    }
  }

  useEffect(() => {
    fetchInvestments()
    fetchBalances()
    fetchTradingData()
  }, [isAuthenticated])

  const fetchInvestments = async () => {
    try {
      const response = await fetch('/api/investments')
      if (response.ok) {
        const data = await response.json()
        setInvestments(data.investments || [])
      }
    } catch (error) {
      console.error('Error fetching investments:', error)
    } finally {
      setLoading(false)
    }
  }

  // Calculate portfolio values based on trading positions + cash
  const tradingPositionsValue = tradingHoldings.reduce((sum, h: any) => sum + (h.shares * h.avg_cost), 0)
  const tradingCashBalance = tradingBalance?.cash_balance || 0
  const portfolioValue = tradingPositionsValue + tradingCashBalance

  // Transfer to Trading handler
  const [transferLoading, setTransferLoading] = useState(false)
  const [transferError, setTransferError] = useState<string | null>(null)
  const [transferAmount, setTransferAmount] = useState('')

  const handleTransfer = async () => {
    setTransferLoading(true)
    setTransferError(null)
    try {
      const amount = Number(transferAmount)
      if (!amount || amount <= 0) {
        setTransferError('Enter a valid amount')
        setTransferLoading(false)
        return
      }
      const res = await fetch('/api/banking/transfer-to-trading', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount })
      })
      const data = await res.json()
      if (!res.ok) {
        setTransferError(data.error || 'Transfer failed')
      } else {
        setTransferAmount('')
        fetchBalances()
        fetchTradingData()
      }
    } catch (err: any) {
      setTransferError('Transfer failed')
    } finally {
      setTransferLoading(false)
    }
  }

  return (
    <Box className={styles.content}>
      {/* Portfolio Summary Section */}
      <PortfolioSummaryCard
        totalValue={portfolioValue}
        cashAvailable={tradingCashBalance}
        investedAmount={tradingPositionsValue}
        onInvestedClick={() => setIsPositionsExpanded(!isPositionsExpanded)}
      />

      {/* Transfer to Trading Section */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
        <input
          type="number"
          min="1"
          placeholder="Amount to transfer"
          value={transferAmount}
          onChange={e => setTransferAmount(e.target.value)}
          style={{ padding: 8, borderRadius: 6, border: '1px solid #444', background: '#181818', color: '#fff', width: 160 }}
          disabled={transferLoading}
        />
        <button
          onClick={handleTransfer}
          disabled={transferLoading}
          style={{ padding: '8px 18px', borderRadius: 6, border: 'none', background: '#00e676', color: '#111', fontWeight: 700, cursor: 'pointer', opacity: transferLoading ? 0.6 : 1 }}
        >
          {transferLoading ? 'Transferring...' : 'Transfer to Trading'}
        </button>
        <span style={{ color: '#aaa', marginLeft: 12, fontSize: 14 }}>
          Banking Balance: ${bankingBalance.toFixed(2)}
        </span>
        {transferError && <span style={{ color: '#ff4d4d', marginLeft: 12 }}>{transferError}</span>}
      </Box>

      {/* Investments Section */}
      <InvestmentsSection
        isPositionsExpanded={isPositionsExpanded}
        onTogglePositions={() => setIsPositionsExpanded(!isPositionsExpanded)}
      />

      {/* All History Section */}
      <Box className={styles.historySection}>
        <Typography variant="h6" className={styles.sectionTitle}>
          ALL HISTORY
        </Typography>
        <List className={styles.historyList}>
          <ListItem
            className={styles.historyItem}
            onClick={() => {
              // Handle transactions click
            }}
          >
            <ListItemText
              primary="All Transactions"
              secondary="Past Transactions"
              className={styles.historyText}
            />
            <IconButton edge="end" className={styles.historyArrow}>
              <ArrowForward />
            </IconButton>
          </ListItem>
          <ListItem
            className={styles.historyItem}
            onClick={() => {
              // Handle documents click
            }}
          >
            <ListItemText
              primary="All Documents"
              secondary="Account Statements, Tax Docs..."
              className={styles.historyText}
            />
            <IconButton edge="end" className={styles.historyArrow}>
              <ArrowForward />
            </IconButton>
          </ListItem>
        </List>
      </Box>
    </Box>
  )
}
