'use client'

/**
 * ASSET DETAIL PAGE - Secondary Trading
 *
 * Build this page to show asset details and allow order placement.
 * You'll also need to build the trading API routes that this page calls.
 *
 * Available: lib/matchingEngine.ts — order matching engine (matchOrder, upsertHolding)
 * Data: import secondaryTradingAssets from '@/data/secondaryTradingAssets.json'
 *   - Each asset has dailyHistory (30 OHLCV candles) and company info
 *   - Order book: templates.orderBook.asks/bids — multiply priceMultiplier × asset.basePrice
 */

import { useParams, useRouter } from 'next/navigation'
import Header from '@/components/Header'
import {
  Box,
  Container,
  Typography,
  Button,
  Paper,
  Grid,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  ButtonGroup,
} from '@mui/material'
import { useState, useEffect, useMemo } from 'react'
import { useTheme } from '@mui/material/styles'
import { ArrowBack } from '@mui/icons-material'
import { useAuth } from '@/contexts/AuthContext'
import { formatCurrency, getSecondaryTradingSymbol, slugify, getSeededColor } from '@/lib/investmentUtils'
import secondaryTradingAssets from '@/data/secondaryTradingAssets.json'
import api from '@/lib/api'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts'

export default function SecondaryTradingDetailPage() {
  const params = useParams()
  const router = useRouter()
  const theme = useTheme()
  const { user, isAuthenticated } = useAuth()

  const investmentSlug = Array.isArray(params.id) ? params.id[0] : params.id
  const decodedSlug = investmentSlug ? decodeURIComponent(investmentSlug) : ''
  const allAssets = secondaryTradingAssets.investments as any[]
  const asset = allAssets.find((a) => a.id === decodedSlug || slugify(a.title) === decodedSlug)

  if (!asset) {
    return (
      <Box sx={{ minHeight: '100vh' }}>
        <Header />
        <Container maxWidth="lg" sx={{ pt: '120px', textAlign: 'center' }}>
          <Typography variant="h5" sx={{ color: '#ffffff' }}>Asset not found</Typography>
          <Button onClick={() => router.push('/investing/secondary-trading')} sx={{ mt: 2, color: theme.palette.primary.main }}>
            Back to Marketplace
          </Button>
        </Container>
      </Box>
    )
  }

  const symbol = getSecondaryTradingSymbol(asset.title, asset.symbol)


  // Chart time period state
  const [chartPeriod, setChartPeriod] = useState<string>('1M')

  // Prepare chart data based on selected period
  const chartData = useMemo(() => {
    const allChartData = asset.dailyHistory.map((day: any, index: number) => {
      const close = day.close
      let percentChange = 0
      
      if (index > 0) {
        const prevClose = asset.dailyHistory[index - 1].close
        percentChange = ((close - prevClose) / prevClose) * 100
      }
      
      return {
        date: new Date(day.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        close: close,
        percentChange: percentChange,
      }
    })

    const totalDays = allChartData.length
    switch (chartPeriod) {
      case '1W':
        return allChartData.slice(-7) // Last 7 days
      case '1M':
        return allChartData // All 30 days
      case '1Y':
        return allChartData // All available data (30 days)
      case 'YTD':
        return allChartData // All available data (30 days)
      default:
        return allChartData
    }
  }, [asset.dailyHistory, chartPeriod])

  // Calculate Y-axis ticks for every dollar from 0
  const yAxisTicks = useMemo(() => {
    const prices = chartData.map((d: any) => d.close)
    const maxPrice = Math.ceil(Math.max(...prices))
    const ticks = []
    for (let i = 0; i <= maxPrice; i++) {
      ticks.push(i)
    }
    return ticks
  }, [chartData])

  // Calculate X-axis ticks - always 8 ticks, even for 7 days (1W)
  const xAxisTicks = useMemo(() => {
    if (chartData.length === 0) return [];
    const totalPoints = chartData.length;
    const ticks = [];
    if (totalPoints < 8) {
      // If less than 8 points, repeat the last date to fill ticks
      for (let i = 0; i < 8; i++) {
        const index = i < totalPoints ? i : totalPoints - 1;
        ticks.push(chartData[index].date);
      }
    } else {
      for (let i = 0; i < 8; i++) {
        let index;
        if (i === 7) {
          index = totalPoints - 1;
        } else {
          index = Math.floor((i * (totalPoints - 1)) / 7);
        }
        ticks.push(chartData[index].date);
      }
    }
    
    return ticks
  }, [chartData])

  // Order form state
  const [orderSide, setOrderSide] = useState<'buy' | 'sell'>('buy')
  const [quantity, setQuantity] = useState<number>(1)
  const [price, setPrice] = useState<number>(asset.currentValue ?? 0)
  const [timeInForce, setTimeInForce] = useState<string>('day')
  const [placing, setPlacing] = useState<boolean>(false)
  const [orderResult, setOrderResult] = useState<any | null>(null)
  // Trading data state
  const [holding, setHolding] = useState<any>(null)
  const [ordersData, setOrdersData] = useState<any[]>([])
  const [trades, setTrades] = useState<any[]>([])
  const [loadingTradingData, setLoadingTradingData] = useState(false)

  // Fetch user's holdings, orders, and trades for this asset
  const fetchTradingData = async () => {
    if (!isAuthenticated || !symbol) return
    setLoadingTradingData(true)
    try {
      const [holdingsRes, ordersRes, tradesRes] = await Promise.all([
        api.get('/trading/holdings').catch(() => ({ data: { holdings: [] } })),
        api.get(`/trading/orders?symbol=${symbol}&limit=20`).catch(() => ({ data: { orders: [] } })),
        api.get(`/trading/trades?symbol=${symbol}&limit=20`).catch(() => ({ data: { trades: [] } })),
      ])
      const h = holdingsRes.data.holdings?.find((x: any) => x.symbol === symbol)
      setHolding(h || null)
      setOrdersData(ordersRes.data.orders || [])
      setTrades(tradesRes.data.trades || [])
    } catch (err) {
      console.error('Error fetching trading data:', err)
    } finally {
      setLoadingTradingData(false)
    }
  }

  useEffect(() => {
    fetchTradingData()
  }, [isAuthenticated, symbol])

  const handlePlaceOrder = async () => {
    if (!isAuthenticated) {
      setOrderResult({ error: 'Please sign in to place orders' })
      return
    }
    if (!quantity || quantity <= 0) {
      setOrderResult({ error: 'Quantity must be greater than 0' })
      return
    }

    setPlacing(true)
    setOrderResult(null)
    try {
      const resp = await api.post('/trading/orders', {
        symbol,
        side: orderSide,
        quantity,
        price,
        timeInForce,
      })
      setOrderResult(resp.data)
      // Refresh trading data after successful order placement
      await fetchTradingData()
    } catch (err: any) {
      setOrderResult({ error: err?.response?.data?.error || err?.message || 'Failed to place order' })
    } finally {
      setPlacing(false)
    }
  }

  return (
    <Box sx={{ minHeight: '100vh' }}>
      <Header />

      <Container maxWidth="lg" sx={{ pt: { xs: '100px', sm: '120px' }, pb: 4 }}>
        <Button
          startIcon={<ArrowBack />}
          onClick={() => router.push('/investing/secondary-trading')}
          sx={{ color: '#ffffff', mb: 2, textTransform: 'none' }}
        >
          Back to Marketplace
        </Button>

        {/* Asset Header */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
          <Box sx={{
            width: 48, height: 48, borderRadius: '12px',
            backgroundColor: getSeededColor(symbol),
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Typography sx={{ color: '#ffffff', fontWeight: 700, fontSize: '16px' }}>
              {symbol.slice(0, 2)}
            </Typography>
          </Box>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700, color: '#ffffff' }}>
              {asset.title}
            </Typography>
            <Typography sx={{ color: '#888888' }}>
              {symbol} &bull; {asset.category}
            </Typography>
          </Box>
        </Box>
        <Typography variant="h3" sx={{ fontWeight: 700, color: '#ffffff', mt: 2 }}>
          {formatCurrency(asset.currentValue)}
        </Typography>
        <Typography sx={{
          color: asset.isPositive ? theme.palette.primary.main : '#ff4d4d',
          fontWeight: 600, mb: 4,
        }}>
          {asset.isPositive ? '+' : ''}{asset.performancePercent.toFixed(2)}%
        </Typography>

        <Paper sx={{ p: 3, border: '1px solid rgba(255,255,255,0.12)', borderRadius: 2, mb: 3, backgroundColor: 'rgba(0,0,0,0.3)' }}>
          <Typography variant="h5" fontWeight={700} gutterBottom sx={{ color: '#fff', fontSize: '1.35rem', letterSpacing: 0.5 }}>Overview</Typography>
          <Typography sx={{ color: '#f3f3f3', fontSize: 15, mb: 1, lineHeight: 1.6 }}>{asset.companyDescription}</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
            <Typography sx={{ color: '#aaa', fontSize: 13 }}><strong>Net Income:</strong> {asset.netIncome || 'N/A'}</Typography>
            <Typography sx={{ color: '#aaa', fontSize: 13 }}><strong>Revenue:</strong> {asset.revenue || 'N/A'}</Typography>
            <Typography sx={{ color: '#aaa', fontSize: 13 }}><strong>Revenue Growth:</strong> {asset.revenueGrowth ?? 'N/A'}%</Typography>
            <Typography sx={{ color: '#aaa', fontSize: 13 }}><strong>Employees:</strong> {asset.employees ?? 'N/A'}</Typography>
            <Typography sx={{ color: '#aaa', fontSize: 13 }}><strong>Founded:</strong> {asset.founded ?? 'N/A'}</Typography>
          </Box>
        </Paper>

        <Paper sx={{ p: 3, border: '1px solid rgba(255,255,255,0.12)', borderRadius: 2, mb: 3, backgroundColor: 'rgba(0,0,0,0.3)' }}>
          <Typography variant="h5" fontWeight={700} gutterBottom sx={{ color: '#fff', fontSize: '1.35rem', letterSpacing: 0.5 }}>Market Stats & Performance</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
            <Typography sx={{ color: '#aaa', fontSize: 13 }}><strong>Market Cap:</strong> {asset.marketCap || 'N/A'}</Typography>
            <Typography sx={{ color: '#aaa', fontSize: 13 }}><strong>Avg Volume:</strong> {asset.avgVolume || 'N/A'}</Typography>
            <Typography sx={{ color: '#aaa', fontSize: 13 }}><strong>Price Range (Yearly):</strong> {asset.priceRange || 'N/A'}</Typography>
            <Typography sx={{ color: '#aaa', fontSize: 13 }}><strong>P/E Ratio:</strong> {asset.peRatio ?? 'N/A'}</Typography>
            <Typography sx={{ color: '#aaa', fontSize: 13 }}><strong>Dividend Yield:</strong> {asset.dividendYield ?? 'N/A'}%</Typography>
          </Box>
        </Paper>

        <Grid container spacing={3}>
          {/* Left Column */}
          <Grid item xs={12} md={8}>
            <Paper sx={{ p: 3, border: '1px solid rgba(255,255,255,0.15)', borderRadius: 2, mb: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h5" fontWeight={700} gutterBottom sx={{ color: '#fff', fontSize: '1.35rem', letterSpacing: 0.5 }}>Price History</Typography>
                <ButtonGroup variant="outlined" size="small">
                  <Button
                    onClick={() => setChartPeriod('1W')}
                    variant={chartPeriod === '1W' ? 'contained' : 'outlined'}
                    sx={{ color: chartPeriod === '1W' ? '#fff' : '#888', borderColor: '#444' }}
                  >
                    1W
                  </Button>
                  <Button
                    onClick={() => setChartPeriod('1M')}
                    variant={chartPeriod === '1M' ? 'contained' : 'outlined'}
                    sx={{ color: chartPeriod === '1M' ? '#fff' : '#888', borderColor: '#444' }}
                  >
                    1M
                  </Button>
                  <Button
                    onClick={() => setChartPeriod('1Y')}
                    variant={chartPeriod === '1Y' ? 'contained' : 'outlined'}
                    sx={{ color: chartPeriod === '1Y' ? '#fff' : '#888', borderColor: '#444' }}
                  >
                    1Y
                  </Button>
                  <Button
                    onClick={() => setChartPeriod('YTD')}
                    variant={chartPeriod === 'YTD' ? 'contained' : 'outlined'}
                    sx={{ color: chartPeriod === 'YTD' ? '#fff' : '#888', borderColor: '#444' }}
                  >
                    YTD
                  </Button>
                </ButtonGroup>
              </Box>
              <Box sx={{ height: 600 }}>
                <ResponsiveContainer width="100%" height="100%">
                  {(() => {
                    // Determine chart color based on price change over selected period
                    let chartColor = theme.palette.primary.main;
                    if (chartData.length > 1) {
                      const first = chartData[0].close;
                      const last = chartData[chartData.length - 1].close;
                      if (last > first) chartColor = '#00e676'; // green
                      else if (last < first) chartColor = '#ff4d4d'; // red
                    }
                    return (
                      <AreaChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                        <XAxis dataKey="date" stroke="#888" ticks={xAxisTicks} tickMargin={10} />
                        <YAxis stroke="#888" tickFormatter={(value) => formatCurrency(value)} ticks={yAxisTicks} tickMargin={11} />
                        <Tooltip
                          cursor={{ fill: 'rgba(255,255,255,0.08)' }}
                          formatter={undefined}
                          content={({ active, payload, label }) => {
                            if (!active || !payload || !payload.length) return null;
                            const d = payload[0].payload;
                            // Try to find the original day in asset.dailyHistory for volume, open, high, low
                            const origDay = asset.dailyHistory.find((day: any) => {
                              const d1 = new Date(day.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                              return d1 === d.date;
                            }) || {};
                            const open = origDay.open ?? '-';
                            const close = d.close ?? '-';
                            const high = origDay.high ?? '-';
                            const low = origDay.low ?? '-';
                            const volume = origDay.volume ?? origDay.Volume ?? '-';
                            const percentChange = d.percentChange ?? 0;
                            const arrow = percentChange > 0 ? '↑' : percentChange < 0 ? '↓' : '→';
                            const changeText = percentChange >= 0
                              ? `(+${percentChange.toFixed(2)}% ${arrow})`
                              : `(${percentChange.toFixed(2)}% ${arrow})`;
                            const isNegative = percentChange < 0;
                            const isPositive = percentChange > 0;
                            return (
                              <div
                                style={{
                                  color: isNegative ? '#ff4d4d' : isPositive ? '#00e676' : '#fff',
                                  fontWeight: 500,
                                  minWidth: 120,
                                  background: '#222',
                                  border: `1px solid ${isNegative ? '#ff4d4d' : isPositive ? '#00e676' : '#444'}`,
                                  borderRadius: 8,
                                  padding: 12,
                                  boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
                                }}
                              >
                                <div style={{ fontSize: 14, marginBottom: 2 }}>{label}</div>
                                <div style={{ fontSize: 15 }}><strong>Open:</strong> {formatCurrency(open)}</div>
                                <div style={{ fontSize: 15 }}><strong>Close:</strong> {formatCurrency(close)} {changeText}</div>
                                <div style={{ fontSize: 15 }}><strong>High:</strong> {formatCurrency(high)}</div>
                                <div style={{ fontSize: 15 }}><strong>Low:</strong> {formatCurrency(low)}</div>
                                <div style={{ fontSize: 15 }}><strong>Volume:</strong> {volume.toLocaleString?.() ?? volume}</div>
                              </div>
                            );
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="close"
                          stroke={chartColor}
                          fill={chartColor}
                          fillOpacity={0.3}
                          strokeWidth={2}
                        />
                      </AreaChart>
                    );
                  })()}
                </ResponsiveContainer>
              </Box>
            </Paper>

            <Paper sx={{ p: 3, border: '1px solid rgba(255,255,255,0.15)', borderRadius: 2, mb: 3 }}>
              <Typography variant="h5" fontWeight={700} gutterBottom sx={{ color: '#fff', fontSize: '1.35rem', letterSpacing: 0.5, mb: 1 }}>Order book</Typography>
              {secondaryTradingAssets.templates?.orderBook ? (
                (() => {
                  const ob = secondaryTradingAssets.templates.orderBook
                  const asks = (ob.asks || []).map((r: any) => ({ price: Number(r.priceMultiplier) * Number(asset.basePrice), size: r.size }))
                  const bids = (ob.bids || []).map((r: any) => ({ price: Number(r.priceMultiplier) * Number(asset.basePrice), size: r.size }))
                  return (
                    <Box sx={{ display: 'flex', gap: 2 }}>
                      <Box sx={{ flex: 1 }}>
                        <Typography sx={{ color: '#bbb', fontSize: 12, mb: 1 }}>Asks (sell)</Typography>
                        <Box sx={{ maxHeight: 220, overflow: 'auto' }}>
                          {asks.map((row: any, i: number) => (
                            <Box key={`ask-${i}`} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}>
                              <Typography sx={{ color: '#ff8a80', fontSize: 13 }}>{formatCurrency(row.price)}</Typography>
                              <Typography sx={{ color: '#bbb', fontSize: 13 }}>{row.size}</Typography>
                            </Box>
                          ))}
                        </Box>
                      </Box>
                      <Box sx={{ flex: 1 }}>
                        <Typography sx={{ color: '#bbb', fontSize: 12, mb: 1 }}>Bids (buy)</Typography>
                        <Box sx={{ maxHeight: 220, overflow: 'auto' }}>
                          {bids.map((row: any, i: number) => (
                            <Box key={`bid-${i}`} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5 }}>
                              <Typography sx={{ color: '#8affc1', fontSize: 13 }}>{formatCurrency(row.price)}</Typography>
                              <Typography sx={{ color: '#bbb', fontSize: 13 }}>{row.size}</Typography>
                            </Box>
                          ))}
                        </Box>
                      </Box>
                    </Box>
                  )
                })()
              ) : (
                <Typography sx={{ color: '#777' }}>No order book available</Typography>
              )}
            </Paper>

          </Grid>

          {/* Right Column */}
          <Grid item xs={12} md={4}>
            <Paper sx={{
              p: 3,
              border: '1px solid rgba(255,255,255,0.15)',
              borderRadius: 2,
              position: { md: 'sticky' },
              top: { md: 100 },
            }}>
              <Typography variant="h5" fontWeight={700} gutterBottom sx={{ color: '#fff', fontSize: '1.35rem', letterSpacing: 0.5, mb: 1 }}>Place an order</Typography>

              <FormControl fullWidth sx={{ mb: 1 }}>
                <InputLabel id="side-label">Side</InputLabel>
                <Select
                  labelId="side-label"
                  value={orderSide}
                  label="Side"
                  onChange={(e) => setOrderSide(String(e.target.value) as 'buy' | 'sell')}
                  size="small"
                >
                  <MenuItem value="buy">Buy</MenuItem>
                  <MenuItem value="sell">Sell</MenuItem>
                </Select>
              </FormControl>

              <TextField
                label="Quantity"
                type="number"
                size="small"
                fullWidth
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                sx={{ mb: 1 }}
              />

              <TextField
                label="Price"
                type="number"
                size="small"
                fullWidth
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                sx={{ mb: 1 }}
              />

              <FormControl fullWidth sx={{ mb: 2 }}>
                <InputLabel id="tif-label">Time in Force</InputLabel>
                <Select
                  labelId="tif-label"
                  value={timeInForce}
                  label="Time in Force"
                  onChange={(e) => setTimeInForce(String(e.target.value))}
                  size="small"
                >
                  <MenuItem value="day">Day</MenuItem>
                  <MenuItem value="gtc">Good Till Cancel</MenuItem>
                </Select>
              </FormControl>

              <Button
                variant="contained"
                fullWidth
                disabled={!isAuthenticated || placing}
                onClick={handlePlaceOrder}
              >
                {placing ? 'Placing...' : (orderSide === 'buy' ? 'Buy' : 'Sell')}
              </Button>

              {orderResult && (
                <Typography sx={{ mt: 2, color: orderResult.error ? '#ff6b6b' : '#88ffb0' }}>
                  {orderResult.error ? orderResult.error : `Order ${orderResult.orderId} — ${orderResult.status}`}
                </Typography>
              )}
            </Paper>

            <Paper sx={{ mt: 2, p: 3, border: '1px solid rgba(255,255,255,0.15)', borderRadius: 2 }}>
              <Typography sx={{ color: '#fff', fontWeight: 700, fontSize: '1.35rem', mb: 2 }}>Your position & orders</Typography>
              {loadingTradingData ? (
                <Typography sx={{ color: '#888', fontSize: 13 }}>Loading...</Typography>
              ) : (
                <Box>
                  {holding && (
                    <Box sx={{ mb: 2, pb: 2, borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                      <Typography sx={{ color: '#bbb', fontSize: 12 }}>Holding</Typography>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1 }}>
                        <Typography sx={{ color: '#fff' }}>{holding.shares} shares</Typography>
                        <Typography sx={{ color: '#888', fontSize: 13 }}>Avg cost: {formatCurrency(holding.avg_cost)}</Typography>
                      </Box>
                    </Box>
                  )}
                  {ordersData.length > 0 && (
                    <Box sx={{ mb: 2, pb: 2, borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                      <Typography sx={{ color: '#bbb', fontSize: 12 }}>Open orders ({ordersData.length})</Typography>
                      {ordersData.map((o: any) => (
                        <Box key={o.id} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5, mt: 0.5 }}>
                          <Typography sx={{ color: o.side === 'buy' ? '#8affc1' : '#ff8a80', fontSize: 12 }}>
                            {o.side.toUpperCase()} {o.quantity} @ {formatCurrency(o.price)}
                          </Typography>
                          <Typography sx={{ color: '#888', fontSize: 11 }}>{o.status}</Typography>
                        </Box>
                      ))}
                    </Box>
                  )}
                  {trades.length > 0 && (
                    <Box>
                      <Typography sx={{ color: '#bbb', fontSize: 12 }}>Recent trades ({trades.length})</Typography>
                      {trades.slice(0, 5).map((t: any) => (
                        <Box key={t.id} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5, mt: 0.5 }}>
                          <Typography sx={{ color: t.userSide === 'buy' ? '#8affc1' : '#ff8a80', fontSize: 12 }}>
                            {t.userSide.toUpperCase()} {t.quantity} @ {formatCurrency(t.price)}
                          </Typography>
                          <Typography sx={{ color: '#888', fontSize: 11 }}>
                            {new Date(t.created_at).toLocaleDateString()}
                          </Typography>
                        </Box>
                      ))}
                    </Box>
                  )}
                  {!holding && ordersData.length === 0 && trades.length === 0 && (
                    <Typography sx={{ color: '#777', fontSize: 13 }}>No positions or orders yet</Typography>
                  )}
                </Box>
              )}
            </Paper>
          </Grid>
        </Grid>
      </Container>
    </Box>
  )
}
