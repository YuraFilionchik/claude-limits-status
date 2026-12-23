import type { Register, ThemeKey } from 'claude-code'

import type { LimitWindow } from '../types'

const LIMITS = { plugin: 'limits-status', key: 'limits' } as const
const NOW = { plugin: 'limits-status', key: 'now' } as const

const LABELS: Record<string, string> = { five_hour: '5ч', seven_day: '7д', spend_limit: '$' }
const BAR_WIDTH = 12

export function formatLeft(ms: number): string {
  if (ms <= 0) return 'сейчас'
  const totalMin = Math.ceil(ms / 60000)
  const d = Math.floor(totalMin / 1440)
  const h = Math.floor((totalMin % 1440) / 60)
  const m = totalMin % 60
  if (d > 0) return `${d}д ${h}ч`
  if (h > 0) return `${h}ч ${String(m).padStart(2, '0')}м`
  return `${m}м`
}

export function bar(percent: number, width = BAR_WIDTH): { filled: string; empty: string } {
  const n = Math.max(0, Math.min(width, Math.round((percent / 100) * width)))
  return { filled: '█'.repeat(n), empty: '░'.repeat(width - n) }
}

export function level(percent: number): ThemeKey {
  if (percent >= 85) return 'error'
  if (percent >= 60) return 'warning'
  return 'success'
}

const WINDOW_MS: Record<string, number> = { five_hour: 5 * 3600_000, seven_day: 7 * 86400_000 }

/** Share of the window already elapsed, 0..100; undefined when the window length is unknown. */
export function elapsedPercent(kind: string, leftMs: number): number | undefined {
  const total = WINDOW_MS[kind]
  if (!total) return undefined
  return Math.max(0, Math.min(100, (1 - leftMs / total) * 100))
}

/** Usage ahead of elapsed time means the window will run out before reset. */
export function pace(used: number, elapsed: number): { mark: string; color: ThemeKey } {
  const diff = used - elapsed
  if (diff > 15) return { mark: '▲', color: 'error' }
  if (diff > 0) return { mark: '▲', color: 'warning' }
  return { mark: '▼', color: 'success' }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    const { rateLimits } = await $.session.usage()
    await $.state.set(LIMITS, rateLimits)
    await $.state.set(NOW, Date.now())
    // countdown refresh once a minute
    $.clock.every(60_000, () => void $.state.set(NOW, Date.now()))
    return r
  })

  on('session.measure', async ($, e, next) => {
    await $.state.set(LIMITS, e.rateLimits)
    await $.state.set(NOW, Date.now())
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)

    const { value: limits = [] as LimitWindow[] } = await $.state.get(LIMITS)
    const { value: now = Date.now() } = await $.state.get(NOW)
    const { Box, Text } = $.ui.resolve(e)

    // The app draws in a proportional font, where █ and ░ differ in width, so
    // there a bar is a colored Box inside a track of fixed width.
    const meter = (percent: number, width: number, color: ThemeKey) => {
      if (e.surface === 'terminal') {
        const { filled, empty } = bar(percent, width)
        return (
          <Text>
            <Text color={color}>{filled}</Text>
            <Text dimColor>{empty}</Text>
          </Text>
        )
      }
      const share = Math.max(0, Math.min(100, Math.round(percent)))
      return (
        <Box flexDirection="row" width={width} height={0.5} backgroundColor="promptBorder">
          {share > 0 ? <Box width={`${share}%`} backgroundColor={color} /> : null}
        </Box>
      )
    }

    if (limits.length === 0) {
      return (
        <Box>
          <Text dimColor>⏱ лимиты появятся после первого ответа</Text>
        </Box>
      )
    }

    return (
      <Box flexDirection="row" flexWrap="wrap" columnGap={4}>
        {limits.map(l => {
          const color = level(l.percentUsed)
          const leftMs = l.resetsAt ? Date.parse(l.resetsAt) - now : undefined
          const left = leftMs !== undefined ? formatLeft(leftMs) : undefined
          const elapsed = leftMs !== undefined ? elapsedPercent(l.kind, leftMs) : undefined
          const p = elapsed !== undefined ? pace(l.percentUsed, elapsed) : undefined
          return (
            <Box key={l.kind} flexDirection="row" alignItems="center" columnGap={1}>
              <Text bold>{LABELS[l.kind] ?? l.kind}</Text>
              {meter(l.percentUsed, BAR_WIDTH, color)}
              <Text bold color={color}>{`${l.percentUsed}%`}</Text>
              {p ? <Text color={p.color}>{p.mark}</Text> : null}
              {elapsed !== undefined ? (
                <Box flexDirection="row" alignItems="center">
                  <Text dimColor>⏳</Text>
                  {meter(elapsed, 8, 'suggestion')}
                </Box>
              ) : null}
              {left ? <Text dimColor>{`↻ ${left}`}</Text> : null}
            </Box>
          )
        })}
      </Box>
    )
  })
}
