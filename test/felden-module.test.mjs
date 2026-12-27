import test from 'node:test'
import assert from 'node:assert/strict'
import { createWildlifeModule } from '../src/index.js'
import { disposeCoat } from '../src/coat.js'

test('createWildlifeModule ignores non-finite signals and retires after dispose', () => {
  const seen = []
  const mod = createWildlifeModule({
    id: 'meadow',
    priority: 5,
    cadence: 2,
    onUpdate(env, dt) {
      seen.push({ ...env, dt })
    },
  })
  const signals = new Map([
    ['time', 10],
    ['season', 0.25],
    ['rainIntensity', 0.5],
    ['temperatureC', 18],
    ['windSpeed', 4],
  ])
  mod.init({ signals })
  mod.update(0.1, { signals })
  assert.equal(seen.length, 1)
  assert.equal(seen[0].time, 10)
  assert.equal(seen[0].windSpeed, 4)

  // Non-finite or non-numeric signals must not poison env.
  signals.set('time', NaN)
  signals.set('windSpeed', Infinity)
  signals.set('rainIntensity', null)
  mod.update(0.1, { signals })
  assert.equal(seen.length, 2)
  assert.equal(seen[1].time, 10)
  assert.equal(seen[1].windSpeed, 4)
  assert.equal(seen[1].rainIntensity, 0.5)

  // Disposed modules do not run updates until re-initialized.
  mod.dispose()
  mod.update(0.1, { signals })
  assert.equal(seen.length, 2)

  mod.init({ signals: { windSpeed: 7 } })
  mod.update(0.2)
  assert.equal(seen.length, 3)
  assert.equal(seen[2].windSpeed, 7)

  assert.throws(() => createWildlifeModule({ id: '' }), TypeError)
  assert.throws(() => createWildlifeModule({ priority: NaN }), TypeError)
  assert.throws(() => createWildlifeModule({ cadence: 0 }), RangeError)
  assert.throws(() => createWildlifeModule({ onUpdate: 'bad' }), TypeError)
  assert.doesNotThrow(() => disposeCoat(null))
})
