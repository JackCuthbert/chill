import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { App } from './app'

describe('App', () => {
  afterEach(cleanup)

  it('shows the session and moves between pages', async () => {
    render(<App />)
    expect(screen.getByRole('button', { name: 'Begin' })).toBeTruthy()
    expect(screen.getByText('20:00')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /^Adjust/ }))
    expect(await screen.findByText('Long sit')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    const name = screen.getByRole('textbox', { name: 'Name of Long sit' })
    name.textContent = 'Evening sit'
    fireEvent.blur(name)
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.getByText('Evening sit')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))

    fireEvent.click(screen.getByRole('button', { name: 'History' }))
    expect(await screen.findByText('No sessions yet.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Backup' }))
    expect(await screen.findByRole('button', { name: 'Export' })).toBeTruthy()
  })

  it('picks the theme on the Settings page', () => {
    render(<App />)
    const root = document.documentElement
    expect(root.dataset['theme']).toBe('system')
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }))
    expect(root.dataset['theme']).toBe('dark')
    fireEvent.click(screen.getByRole('radio', { name: 'Light' }))
    expect(root.dataset['theme']).toBe('light')
    fireEvent.click(screen.getByRole('radio', { name: 'System' }))
    expect(root.dataset['theme']).toBe('system')
  })

  it('links the designer and sound credits on the Settings page', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    expect(
      screen.getByRole('link', { name: 'Jack Cuthbert' }).getAttribute('href'),
    ).toBe('https://jackcuthbert.dev')
    expect(screen.getByRole('link', { name: 'Bell 1' })).toBeTruthy()
    expect(
      screen
        .getByRole('link', { name: 'MIT License with the Commons Clause' })
        .getAttribute('href'),
    ).toBe('https://github.com/JackCuthbert/chill/blob/main/LICENSE')
  })

  it('offers the languages and a link to help translate', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Language: English' }))
    const english = await screen.findByRole('menuitemradio', {
      name: 'English',
    })
    expect(english.getAttribute('aria-checked')).toBe('true')
    expect(screen.queryByRole('menuitemradio', { name: /System/ })).toBeNull()
    expect(
      screen
        .getByRole('menuitem', { name: 'Help translate' })
        .getAttribute('href'),
    ).toBe('https://github.com/JackCuthbert/chill/tree/main/src/locales')
  })

  it('switches to Japanese from the language menu', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Language: English' }))
    fireEvent.click(
      await screen.findByRole('menuitemradio', { name: '日本語' }),
    )
    expect(await screen.findByRole('button', { name: 'はじめる' })).toBeTruthy()
    expect(document.documentElement.lang).toBe('ja')
    fireEvent.click(screen.getByRole('button', { name: '言語：日本語' }))
    fireEvent.click(
      await screen.findByRole('menuitemradio', { name: 'English' }),
    )
    expect(await screen.findByRole('button', { name: 'Begin' })).toBeTruthy()
  })
})
