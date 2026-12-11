import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Timeline } from './timeline'

function Harness() {
  const [offsets, setOffsets] = useState([0, 600, 1200, 1800])
  return (
    <Timeline
      duration={1800}
      offsets={offsets}
      sound="temple"
      endSound="temple"
      selected={null}
      onSelect={() => {}}
      onChange={setOffsets}
    />
  )
}

describe('Timeline', () => {
  afterEach(cleanup)

  it('does not hand a dragged-off bell to the bell after it', () => {
    render(<Harness />)
    const track = screen.getByRole('group')
    track.setPointerCapture = () => {}
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 300, 58),
    )
    const bells = () => [...track.querySelectorAll('[data-bell]')]
    const dragged = bells()[2]
    if (!dragged) throw new Error('no bell')

    fireEvent.pointerMove(dragged, { clientX: 200, clientY: 0 })
    fireEvent.pointerDown(dragged, { clientX: 200, clientY: 0 })
    fireEvent.pointerMove(track, { clientX: 200, clientY: 40 })
    fireEvent.pointerUp(track)

    expect(bells()).toHaveLength(3)
    expect(bells()).not.toContain(dragged)
    expect(track.querySelector('.chill-track-tip')).toBeNull()
  })

  it('removes a bell dragged up off the line', () => {
    render(<Harness />)
    const track = screen.getByRole('group')
    track.setPointerCapture = () => {}
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 300, 58),
    )
    const bells = () => [...track.querySelectorAll('[data-bell]')]
    const dragged = bells()[1]
    if (!dragged) throw new Error('no bell')

    fireEvent.pointerDown(dragged, { clientX: 100, clientY: 30 })
    fireEvent.pointerMove(track, { clientX: 100, clientY: 5 })
    fireEvent.pointerUp(track)

    expect(bells()).toHaveLength(3)
  })
})
