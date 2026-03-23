'use client'

/**
 * SECONDARY MARKETPLACE - Asset Listing Page
 *
 * Build this page to display available trading assets with filtering and search.
 * Navigate to /investing/secondary-trading/[id] on asset click.
 *
 * Data: GET /api/trading/assets → { assets: [...], total: 5 }
 * Or: import secondaryTradingAssets from '@/data/secondaryTradingAssets.json'
 * Utils: import { formatCurrency, slugify } from '@/lib/investmentUtils'
 */

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Header from '@/components/Header'
import {
  Box,
  Container,
  Typography,
  Grid,
  Paper,
  TextField,
  Select,
  MenuItem,
  InputAdornment,
  IconButton,
  Pagination,
} from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { useAuth } from '@/contexts/AuthContext'
import secondaryTradingAssets from '@/data/secondaryTradingAssets.json'
import { formatCurrency, getSecondaryTradingSymbol, getSeededColor } from '@/lib/investmentUtils'
import SearchIcon from '@mui/icons-material/Search'
import ClearIcon from '@mui/icons-material/Clear'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'

type Asset = {
  id: string
  title: string
  category: string
  basePrice: number
  previousValue: number
  currentValue: number
  performancePercent: number
  isPositive: boolean
  volume: string
  companyDescription: string
  symbol?: string
}

export default function SecondaryTradingPage() {
  const router = useRouter()
  const theme = useTheme()
  const { user, isAuthenticated } = useAuth()
  const allAssets = secondaryTradingAssets.investments as Asset[]

  const [searchText, setSearchText] = useState<string>('')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [sortOption, setSortOption] = useState<string>('name_asc')
  const [pageSize, setPageSize] = useState<number>(25)
  const [currentPage, setCurrentPage] = useState<number>(1)

  const categories = useMemo(() => {
    const setCat = new Set(allAssets.map(a => a.category || 'other'))
    return ['all', ...Array.from(setCat).sort()]
  }, [allAssets])

  const filteredAssets = useMemo(() => {
    const q = searchText.trim().toLowerCase()
    return allAssets.filter(a => {
      const matchesQuery = !q || (`${a.title} ${a.symbol || ''}`).toLowerCase().includes(q)
      const matchesCategory = categoryFilter === 'all' || a.category === categoryFilter
      return matchesQuery && matchesCategory
    })
  }, [allAssets, searchText, categoryFilter])

  const capitalize = (s: string) => s.split(/[-_ ]+/).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')

  const displayedAssets = useMemo(() => {
    const list = [...filteredAssets]
    switch (sortOption) {
      case 'name_asc':
        return list.sort((a, b) => a.title.localeCompare(b.title))
      case 'name_desc':
        return list.sort((a, b) => b.title.localeCompare(a.title))
      case 'price_asc':
        return list.sort((a, b) => (a.currentValue ?? 0) - (b.currentValue ?? 0))
      case 'price_desc':
        return list.sort((a, b) => (b.currentValue ?? 0) - (a.currentValue ?? 0))
      case 'perf_asc':
        return list.sort((a, b) => (a.performancePercent ?? 0) - (b.performancePercent ?? 0))
      case 'perf_desc':
        return list.sort((a, b) => (b.performancePercent ?? 0) - (a.performancePercent ?? 0))
      default:
        return list
    }
  }, [filteredAssets, sortOption])

  const pageCount = Math.max(1, Math.ceil(displayedAssets.length / pageSize))
  const paginatedAssets = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return displayedAssets.slice(start, start + pageSize)
  }, [displayedAssets, currentPage, pageSize])

  // ─── Replace this placeholder layout with your implementation ───

  return (
    <Box sx={{ minHeight: '100vh' }}>
      <Header />

      <Container maxWidth="lg" sx={{ pt: { xs: '100px', sm: '120px' }, pb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, color: '#ffffff', mb: 1 }}>
          Secondary Marketplace
        </Typography>
        <Typography sx={{ color: '#888888', mb: 4 }}>
          Browse and trade digital securities on the secondary market.
        </Typography>

        {/* Search & Filters */}
        <Paper sx={{
          p: 2, mb: 3,
          border: '1px solid rgba(255,255,255,0.15)',
          borderRadius: 2,
        }}>
          <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
            <TextField
              size="small"
              placeholder="Search by name or symbol"
              value={searchText}
              onChange={(e) => { setSearchText(e.target.value); setCurrentPage(1) }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start"><SearchIcon sx={{ color: '#999' }} /></InputAdornment>
                ),
                endAdornment: (
                  searchText ? (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => { setSearchText(''); setCurrentPage(1) }}>
                        <ClearIcon sx={{ color: '#999' }} />
                      </IconButton>
                    </InputAdornment>
                  ) : null
                )
              }}
              sx={{ minWidth: 260, backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: 1 }}
            />

            <Select
              size="small"
              value={categoryFilter}
              onChange={(e) => { setCategoryFilter(String(e.target.value)); setCurrentPage(1) }}
              sx={{ minWidth: 160, backgroundColor: 'rgba(255,255,255,0.02)', color: '#fff' }}
            >
              {categories.map(cat => (
                <MenuItem key={cat} value={cat}>{cat === 'all' ? 'All categories' : capitalize(cat)}</MenuItem>
              ))}
            </Select>

            <Select
              size="small"
              value={sortOption}
              onChange={(e) => { setSortOption(String(e.target.value)); setCurrentPage(1) }}
              sx={{ minWidth: 200, backgroundColor: 'rgba(255,255,255,0.02)', color: '#fff' }}
            >
              <MenuItem value="name_asc">Name (A–Z)</MenuItem>
              <MenuItem value="name_desc">Name (Z–A)</MenuItem>
              <MenuItem value="price_asc">Price ↑</MenuItem>
              <MenuItem value="price_desc">Price ↓</MenuItem>
              <MenuItem value="perf_asc">Performance ↑</MenuItem>
              <MenuItem value="perf_desc">Performance ↓</MenuItem>
            </Select>
            <Select
              size="small"
              value={String(pageSize)}
              onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1) }}
              sx={{ minWidth: 120, backgroundColor: 'rgba(255,255,255,0.02)', color: '#fff' }}
            >
              <MenuItem value="25">25 per page</MenuItem>
              <MenuItem value="50">50 per page</MenuItem>
            </Select>

            <Box sx={{ ml: 1, color: '#888', fontSize: 13 }}>
              {displayedAssets.length} assets
            </Box>
          </Box>
        </Paper>

        {/* Asset Cards */}
        <Grid container spacing={2}>
          {paginatedAssets.map((asset) => {
            const symbol = getSecondaryTradingSymbol(asset.title, asset.symbol)
            return (
              <Grid item xs={12} sm={6} md={4} key={asset.id}>
                <Paper
                  onClick={() => router.push(`/investing/secondary-trading/${asset.id}`)}
                  sx={{
                    p: 2.5,
                    border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: 2,
                    cursor: 'pointer',
                    '&:hover': { borderColor: 'rgba(0, 255, 136, 0.3)' },
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
                    <Box sx={{
                      width: 36, height: 36, borderRadius: '8px',
                      backgroundColor: getSeededColor(symbol),
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <Typography sx={{ color: '#fff', fontWeight: 700, fontSize: '13px' }}>
                        {symbol.slice(0, 2)}
                      </Typography>
                    </Box>
                    <Box>
                      <Typography sx={{ color: '#ffffff', fontWeight: 600, fontSize: '14px' }}>
                        {asset.title}
                      </Typography>
                      <Typography sx={{ color: '#888', fontSize: '12px' }}>
                        {symbol}
                      </Typography>
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <Typography sx={{ color: '#ffffff', fontWeight: 700, fontSize: '18px' }}>
                      {formatCurrency(asset.currentValue)}
                    </Typography>
                    <Typography sx={{
                      color: asset.isPositive ? theme.palette.primary.main : '#ff4d4d',
                      fontWeight: 600, fontSize: '13px',
                    }}>
                      {asset.isPositive ? '+' : ''}{asset.performancePercent.toFixed(2)}%
                    </Typography>
                  </Box>
                </Paper>
              </Grid>
            )
          })}
        </Grid>

        {/* Pagination Controls */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 3 }}>
          <Box>
            <Typography sx={{ color: '#888', fontSize: 13 }}>
              Showing {(displayedAssets.length === 0) ? 0 : (Math.min(displayedAssets.length, (currentPage - 1) * pageSize + 1))}
              {' '}–{' '}
              {Math.min(currentPage * pageSize, displayedAssets.length)} of {displayedAssets.length}
            </Typography>
          </Box>

          <Pagination
            count={pageCount}
            page={currentPage}
            onChange={(_, p) => setCurrentPage(p)}
            color="primary"
            shape="rounded"
          />
        </Box>
      </Container>
    </Box>
  )
}
