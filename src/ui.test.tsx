import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RadioList, Stepper, Switch } from './ui'

describe('RadioList', () => {
  it('checks the current value and reports a new pick', () => {
    const onChange = vi.fn()
    render(
      <RadioList
        label="Bell"
        value="a"
        options={[
          { value: 'a', label: 'Temple' },
          { value: 'b', label: 'Bowl' },
        ]}
        onChange={onChange}
      />,
    )
    const [first, second] = screen.getAllByRole('radio')
    expect(first).toHaveProperty('checked', true)
    if (second) fireEvent.click(second)
    expect(onChange).toHaveBeenCalledWith('b')
  })
})

describe('Stepper', () => {
  it('steps through the values and stops at the ends', () => {
    const onChange = vi.fn()
    render(
      <Stepper
        label="Settle in"
        value={0}
        values={[0, 5, 10]}
        format={String}
        onChange={onChange}
      />,
    )
    expect(
      screen.getByRole('button', { name: 'Less settle in' }),
    ).toHaveProperty('disabled', true)
    fireEvent.click(screen.getByRole('button', { name: 'More settle in' }))
    expect(onChange).toHaveBeenCalledWith(5)
  })
})

describe('Switch', () => {
  it('reports the new state', () => {
    const onChange = vi.fn()
    render(<Switch label="Same bell" checked onChange={onChange} />)
    fireEvent.click(screen.getByRole('switch', { name: 'Same bell' }))
    expect(onChange).toHaveBeenCalledWith(false)
  })
})
