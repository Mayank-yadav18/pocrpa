import { useCallback, useEffect, useState } from 'react'
import { Download, FileSpreadsheet, FileText } from 'lucide-react'
import { api, ApiError } from '@/lib/api'
import { addDays, iso, todayISO } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { PageHeader, Spinner } from '@/components/ui/misc'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Alert, Field, Input } from '@/components/ui/form'

interface ReportInfo { type: string; title: string; description: string; usesDates: boolean }
interface ReportData {
  type: string; title: string; subtitle?: string
  kpis: { label: string; value: string }[]
  chart?: { title: string; labels: string[]; values: number[] }
  columns: string[]; rows: string[][]
}

const BAR_COLOURS = ['bg-primary', 'bg-sky-500', 'bg-emerald-500', 'bg-amber-500']

function BarChart({ chart }: { chart: NonNullable<ReportData['chart']> }) {
  const max = Math.max(1, ...chart.values)
  if (!chart.labels.length) return null
  return (
    <Card>
      <CardContent className="pt-5">
        <p className="mb-3 text-sm font-semibold">{chart.title}</p>
        <div className="flex items-end gap-2 overflow-x-auto">
          {chart.values.map((v, i) => (
            <div key={i} className="flex min-w-[36px] flex-1 flex-col items-center gap-1" title={`${chart.labels[i]}: ${v}`}>
              <span className="text-[11px] text-muted-foreground">{Math.round(v * 10) / 10}</span>
              <div className="flex h-32 w-full items-end">
                <div className={cn('w-full rounded-t', BAR_COLOURS[i % BAR_COLOURS.length])} style={{ height: `${Math.max(3, (v / max) * 100)}%` }} />
              </div>
              <span className="w-full truncate text-center text-[11px] text-muted-foreground">{chart.labels[i]}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function Reports() {
  const [list, setList] = useState<ReportInfo[]>([])
  const [type, setType] = useState('attendance')
  const [from, setFrom] = useState(() => iso(new Date(new Date().getFullYear(), new Date().getMonth(), 1)))
  const [to, setTo] = useState(todayISO())
  const [data, setData] = useState<ReportData | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  useEffect(() => { api.get<ReportInfo[]>('/api/reports').then(setList).catch((e) => setError(e instanceof ApiError ? e.message : 'Could not load')) }, [])

  const qs = `from=${from}&to=${to}`
  const run = useCallback(() => {
    setLoading(true); setError('')
    api.get<ReportData>(`/api/reports/${type}?${qs}`).then(setData).catch((e) => { setData(null); setError(e instanceof ApiError ? e.message : 'Could not build the report') }).finally(() => setLoading(false))
  }, [type, qs])
  useEffect(() => { run() }, [run])

  const current = list.find((r) => r.type === type)

  async function download(format: 'xlsx' | 'pdf') {
    setBusy(format); setError('')
    try {
      if (import.meta.env.VITE_DEMO === 'true') {
        // the demo has no server to build Excel/PDF, so give a CSV that opens in Excel
        if (!data) return
        const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`
        const csv = [data.columns, ...data.rows].map((r) => r.map(esc).join(',')).join('\n')
        save(new Blob(['﻿' + csv], { type: 'text/csv' }), `pocrpa-${type}-${todayISO()}.csv`)
      } else {
        save(await api.blob(`/api/reports/${type}/export?format=${format}&${qs}`), `pocrpa-${type}-${todayISO()}.${format}`)
      }
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Download failed') } finally { setBusy('') }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Reports" description="Pick a report, check it on screen, then download it as Excel or PDF."
        actions={<div className="flex gap-2">
          <Button variant="outline" onClick={() => download('xlsx')} disabled={!data || !!busy}><FileSpreadsheet className="h-4 w-4" /> Excel</Button>
          <Button variant="outline" onClick={() => download('pdf')} disabled={!data || !!busy}><FileText className="h-4 w-4" /> PDF</Button>
        </div>} />
      {error && <Alert>{error}</Alert>}

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <div className="space-y-4">
          <Card><CardContent className="space-y-1 p-2">
            {list.map((r) => (
              <button key={r.type} onClick={() => setType(r.type)} className={cn('w-full rounded-md px-3 py-2 text-left transition-colors', r.type === type ? 'bg-primary/10 text-primary' : 'hover:bg-muted')}>
                <p className="text-sm font-medium">{r.title}</p>
                <p className="text-xs text-muted-foreground">{r.description}</p>
              </button>
            ))}
          </CardContent></Card>
          {current?.usesDates && (
            <Card><CardContent className="space-y-3 pt-5">
              <Field label="From"><Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></Field>
              <Field label="To"><Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></Field>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => { setFrom(todayISO()); setTo(todayISO()) }}>Today</Button>
                <Button size="sm" variant="outline" onClick={() => { const y = iso(addDays(new Date(), -1)); setFrom(y); setTo(y) }}>Yesterday</Button>
                <Button size="sm" variant="outline" onClick={() => { setFrom(iso(new Date(new Date().getFullYear(), new Date().getMonth(), 1))); setTo(todayISO()) }}>This month</Button>
                <Button size="sm" variant="outline" onClick={() => { setFrom(iso(addDays(new Date(), -89))); setTo(todayISO()) }}>Last 90 days</Button>
              </div>
            </CardContent></Card>
          )}
        </div>

        <div className="min-w-0 space-y-4">
          {loading && !data ? <div className="flex justify-center py-16"><Spinner /></div> : data && (
            <>
              <div>
                <h2 className="text-lg font-semibold">{data.title}</h2>
                {data.subtitle && <p className="text-sm text-muted-foreground">{data.subtitle}</p>}
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {data.kpis.map((k) => (
                  <Card key={k.label}><CardContent className="pt-5">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">{k.label}</p>
                    <p className="mt-1 text-xl font-semibold">{k.value}</p>
                  </CardContent></Card>
                ))}
              </div>
              {data.chart && <BarChart chart={data.chart} />}
              <Card><CardContent className="overflow-x-auto p-0">
                <table className="w-full text-sm">
                  <thead><tr className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    {data.columns.map((c) => <th key={c} className="whitespace-nowrap px-3 py-2 font-medium">{c}</th>)}
                  </tr></thead>
                  <tbody>
                    {data.rows.map((r, i) => (
                      <tr key={i} className="border-b last:border-0 hover:bg-muted/30">
                        {r.map((v, j) => <td key={j} className={cn('whitespace-nowrap px-3 py-2', j === 0 && 'font-medium')}>{v}</td>)}
                      </tr>
                    ))}
                    {!data.rows.length && <tr><td colSpan={data.columns.length} className="px-3 py-10 text-center text-muted-foreground">No data for this period.</td></tr>}
                  </tbody>
                </table>
              </CardContent></Card>
              <p className="flex items-center gap-1 text-xs text-muted-foreground"><Download className="h-3 w-3" /> Downloads contain exactly what you see here.</p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
