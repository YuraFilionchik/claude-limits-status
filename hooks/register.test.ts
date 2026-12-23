import { expect, test } from 'claude-code/testing'

import { bar, elapsedPercent, formatLeft, level, pace } from './register'

test('formats countdown, bars and levels', () => {
  expect(formatLeft(2 * 3600_000 + 4 * 60_000)).toBe('2ч 04м')
  expect(formatLeft(3 * 86400_000 + 4 * 3600_000)).toBe('3д 4ч')
  expect(formatLeft(-1)).toBe('сейчас')
  expect(bar(50, 10)).toEqual({ filled: '█████', empty: '░░░░░' })
  expect(bar(150, 4).empty).toBe('')
  expect(level(30)).toBe('success')
  expect(level(70)).toBe('warning')
  expect(level(90)).toBe('error')
  expect(elapsedPercent('five_hour', 2.5 * 3600_000)).toBe(50)
  expect(elapsedPercent('spend_limit', 1000)).toBe(undefined)
  expect(pace(70, 50).color).toBe('error')
  expect(pace(55, 50).color).toBe('warning')
  expect(pace(30, 50)).toEqual({ mark: '▼', color: 'success' })
})

const BAND = {
  plugin: 'limits-status',
  component: 'AbovePrompt',
  props: { hasSurvey: false },
} as const

test('bars keep a fixed width: Boxes in the app, characters on the terminal', async ($, on) => {
  on('state.get', (_, e) => ({
    value: {
      value: e.key === 'now' ? 0 : [{ kind: 'spend_limit', percentUsed: 25 }],
      version: 1,
    },
  }))

  const app = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await app.findAll({ type: 'Text', text: /[█░]/ })).toHaveLength(0)
  const boxes = await app.findAll({ type: 'Box' })
  expect(boxes.filter(b => b.props.width === 12)).toHaveLength(1)
  expect(boxes.filter(b => b.props.width === '25%')).toHaveLength(1)
  await app.unmount()

  const term = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await term.find({ type: 'Text', text: /^█+$/ }))?.text).toBe('███')
  await term.unmount()
})
