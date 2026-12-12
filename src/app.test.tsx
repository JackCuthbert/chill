import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AmbiencePlayer } from './ambience'
import { App } from './app'
import { exportFile, getData, update, updateVideo, type Video } from './store'

// Flips the test video's bells mark from its options in the Library.
async function toggleBells() {
  const options = screen.getByRole('button', {
    name: 'Options for dQw4w9WgXcQ',
  })
  fireEvent.click(options)
  const popup = await screen.findByRole('dialog')
  fireEvent.click(within(popup).getByRole('switch', { name: 'Use with bells' }))
  fireEvent.click(options)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}

// The names of the buttons under a running session, in order.
const runButtons = () =>
  [...document.querySelectorAll('.run-row button')].map(
    (b) => b.getAttribute('aria-label') ?? b.textContent,
  )

function testVideo(youtubeId: string, title: string): Video {
  return {
    youtubeId,
    title,
    unavailable: false,
    useCount: 0,
    createdAt: new Date().toISOString(),
  }
}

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
    expect(await screen.findByRole('button', { name: 'Export' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'About' }))
    expect(
      await screen.findByRole('heading', { name: 'About Only Sitting' }),
    ).toBeTruthy()
  })

  it('imports a backup from the Settings page', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    expect(screen.getByRole('button', { name: 'Import' })).toBeTruthy()
    const file = new File([exportFile(getData())], 'chill.json', {
      type: 'application/json',
    })
    fireEvent.change(screen.getByLabelText('Import a backup'), {
      target: { files: [file] },
    })
    expect((await screen.findByRole('status')).textContent).toMatch(/^Added /)
  })

  it('goes back to Sit from the Only Sitting mark', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'History' }))
    expect(await screen.findByText('No sessions yet.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Only Sitting' }))
    expect(screen.queryByText('No sessions yet.')).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Sit' }).getAttribute('aria-current'),
    ).toBe('page')
    expect(screen.getByRole('button', { name: 'Begin' })).toBeTruthy()
  })

  it('moves between pages from the page menu', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    const sit = await screen.findByRole('menuitem', { name: 'Sit' })
    expect(sit.getAttribute('aria-current')).toBe('page')
    fireEvent.click(screen.getByRole('menuitem', { name: 'History' }))
    expect(await screen.findByText('No sessions yet.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Only Sitting' }))
  })

  it('picks the language on the Settings page, with a note on AI', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: 'English' }).checked,
    ).toBe(true)
    expect(screen.getByRole('radio', { name: '日本語' })).toBeTruthy()
    expect(screen.getByText(/translated by AI/)).toBeTruthy()
    expect(
      screen.getByRole('link', { name: 'help translate' }).getAttribute('href'),
    ).toBe('https://github.com/JackCuthbert/only-sitting/tree/main/src/locales')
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

  it('links the designer and sound credits on the About page', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'About' }))
    expect(
      screen.getByRole('link', { name: 'Jack' }).getAttribute('href'),
    ).toBe('https://jackcuthbert.dev')
    expect(screen.getByRole('link', { name: 'Bell 1' })).toBeTruthy()
    expect(
      screen.getByRole('link', { name: '16707donder 02.mp3' }),
    ).toBeTruthy()
    expect(
      screen.getByRole('link', { name: 'Pink_noise.ogg' }).getAttribute('href'),
    ).toBe('https://commons.wikimedia.org/wiki/File:Pink_noise.ogg')
    expect(
      screen.getByRole('link', { name: 'Blanket' }).getAttribute('href'),
    ).toBe('https://github.com/rafaelmardojai/blanket')
    expect(
      screen
        .getByRole('link', { name: 'MIT License with the Commons Clause' })
        .getAttribute('href'),
    ).toBe('https://github.com/JackCuthbert/only-sitting/blob/main/LICENSE')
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
    ).toBe('https://github.com/JackCuthbert/only-sitting/tree/main/src/locales')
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

  it('shows the video picker on the menu for a video session', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Adjust/ }))
    fireEvent.click(await screen.findByRole('radio', { name: /^Video/ }))

    expect(await screen.findByRole('heading', { name: 'Video' })).toBeTruthy()
    expect(
      screen.queryByRole('button', { name: /^Session settings/ }),
    ).toBeNull()
    expect(screen.queryByText('Settle in')).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: /^Bells/ }))
  })

  it('links to the Library from the video list', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Adjust/ }))
    fireEvent.click(await screen.findByRole('radio', { name: /^Video/ }))
    fireEvent.click(await screen.findByRole('link', { name: 'Add video' }))
    await waitFor(() => expect(location.hash).toBe('#/library'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    // Ready to paste a link.
    expect(document.activeElement).toBe(
      screen.getByRole('textbox', { name: 'YouTube link' }),
    )

    update((data) => ({
      ...data,
      setup: { ...data.setup, source: 'bells' },
      videos: [
        {
          youtubeId: 'dQw4w9WgXcQ',
          title: 'Rain',
          unavailable: false,
          useCount: 0,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    }))
    history.replaceState(null, '', location.pathname)
    cleanup()
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Adjust/ }))
    fireEvent.click(await screen.findByRole('radio', { name: /^Video/ }))
    const add = await screen.findByRole('link', { name: 'Add video' })
    expect(add.getAttribute('href')).toBe('#/library')
    fireEvent.click(screen.getByRole('radio', { name: /^Bells/ }))
    update((data) => ({ ...data, videos: [] }))
  })

  it('marks a video for bells and picks it as a background video', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')))
    history.replaceState(null, '', '#/library')
    render(<App />)
    fireEvent.change(
      await screen.findByRole('textbox', { name: 'YouTube link' }),
      { target: { value: 'https://youtu.be/dQw4w9WgXcQ' } },
    )
    fireEvent.click(screen.getByRole('switch', { name: 'Use with bells' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(getData().videos[0]).toMatchObject({
      youtubeId: 'dQw4w9WgXcQ',
      bells: true,
    })
    expect(screen.getByText('With bells')).toBeTruthy()

    // The mark can change after adding, from the video's options.
    await toggleBells()
    expect(getData().videos[0]?.bells).toBe(false)
    expect(screen.queryByText('With bells')).toBeNull()
    await toggleBells()
    expect(getData().videos[0]?.bells).toBe(true)

    // The Filter can leave out the videos marked for bells.
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }))
    fireEvent.click(
      await screen.findByRole('button', { name: 'Without bells' }),
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Clear filter' }))
    expect(screen.getByText('With bells')).toBeTruthy()

    history.replaceState(null, '', location.pathname)
    cleanup()
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Adjust/ }))
    // A marked video is not a video session of its own.
    fireEvent.click(await screen.findByRole('radio', { name: /^Video/ }))
    expect(await screen.findByRole('link', { name: 'Add video' })).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: /^Bells/ }))
    fireEvent.click(
      await screen.findByRole('button', { name: /^Background video/ }),
    )
    fireEvent.click(await screen.findByRole('radio', { name: /^dQw4w9WgXcQ/ }))
    expect(getData().setup.ambienceVideo).toEqual({
      id: 'dQw4w9WgXcQ',
      volume: 50,
      fade: true,
    })
    expect(screen.getByRole('slider', { name: 'Video volume' })).toBeTruthy()
    // Its options: the volume, and the fade, on at first.
    expect(screen.getByRole('heading', { name: 'Options' })).toBeTruthy()
    const fade = screen.getByRole<HTMLInputElement>('switch', {
      name: 'Fade in and out',
    })
    expect(fade.checked).toBe(true)
    fireEvent.click(fade)
    expect(getData().setup.ambienceVideo?.fade).toBe(false)
    fireEvent.click(fade)
    // None is first in the list, which Change opens.
    expect(screen.queryByRole('radio', { name: /^None/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Change' }))
    expect(screen.getAllByRole('radio')[0]).toBe(
      screen.getByRole('radio', { name: /^None/ }),
    )
    fireEvent.click(screen.getByRole('radio', { name: /^None/ }))
    expect(getData().setup.ambienceVideo).toBe(null)

    // The sounds and a background video are one or the other, and each asks
    // before it turns the other off.
    act(() =>
      update((data) => ({
        ...data,
        setup: { ...data.setup, ambience: { birds: 30 } },
      })),
    )
    fireEvent.click(screen.getByRole('radio', { name: /^dQw4w9WgXcQ/ }))
    let confirm = await screen.findByRole('alertdialog', {
      name: 'Turn off the Sound mixer?',
    })
    expect(confirm.textContent).toContain('Playing this video turns off Birds')
    fireEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    expect(getData().setup.ambienceVideo).toBe(null)
    expect(getData().setup.ambience).toEqual({ birds: 30 })
    fireEvent.click(screen.getByRole('radio', { name: /^dQw4w9WgXcQ/ }))
    confirm = await screen.findByRole('alertdialog', {
      name: 'Turn off the Sound mixer?',
    })
    fireEvent.click(
      within(confirm).getByRole('button', { name: 'Play this video' }),
    )
    expect(getData().setup.ambienceVideo?.id).toBe('dQw4w9WgXcQ')
    expect(getData().setup.ambience).toEqual({})

    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    fireEvent.click(await screen.findByRole('button', { name: /^Sound mixer/ }))
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Rain' }))
    confirm = await screen.findByRole('alertdialog', {
      name: 'Turn off the background video?',
    })
    fireEvent.click(
      within(confirm).getByRole('button', { name: 'Turn on Rain' }),
    )
    expect(getData().setup.ambienceVideo).toBe(null)
    expect(getData().setup.ambience).toEqual({ rain: 50 })

    update((data) => ({
      ...data,
      videos: [],
      setup: { ...data.setup, ambience: {} },
    }))
    vi.unstubAllGlobals()
  })

  it('changes the bell and video volume while sitting', async () => {
    // The first bell rings at once, and jsdom has no audio playback.
    const play = vi
      .spyOn(HTMLMediaElement.prototype, 'play')
      .mockResolvedValue(undefined)
    const before = getData()
    update((data) => ({
      ...data,
      videos: [
        {
          youtubeId: 'dQw4w9WgXcQ',
          title: 'Rain',
          bells: true,
          unavailable: false,
          useCount: 0,
          createdAt: new Date().toISOString(),
        },
      ],
      setup: {
        ...data.setup,
        source: 'bells',
        warmup: 0,
        ambienceVideo: { id: 'dQw4w9WgXcQ', volume: 40, fade: true },
      },
    }))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Begin' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Volume' }))
    const popup = await screen.findByRole('dialog')
    fireEvent.change(
      within(popup).getByRole('slider', { name: 'Bell volume' }),
      {
        target: { value: '30' },
      },
    )
    expect(getData().volume).toBe(30)
    const video = within(popup).getByRole<HTMLInputElement>('slider', {
      name: 'Video volume',
    })
    expect(video.value).toBe('40')
    fireEvent.change(video, { target: { value: '70' } })
    expect(getData().setup.ambienceVideo).toEqual({
      id: 'dQw4w9WgXcQ',
      volume: 70,
      fade: true,
    })
    // Space on a slider does not pause the session.
    fireEvent.keyDown(video, { key: ' ' })
    expect(document.querySelector('.run-resume')).toBeNull()
    update(() => before)
    play.mockRestore()
  })

  it('changes the sound volumes while sitting', async () => {
    // The first bell rings at once, and jsdom has no audio playback.
    const play = vi
      .spyOn(HTMLMediaElement.prototype, 'play')
      .mockResolvedValue(undefined)
    vi.stubGlobal(
      'AudioContext',
      class {
        destination = {}
        createGain = () => ({ gain: { value: 0 }, connect: () => {} })
      },
    )
    const set = vi
      .spyOn(AmbiencePlayer.prototype, 'set')
      .mockResolvedValue(undefined)
    const fade = vi
      .spyOn(AmbiencePlayer.prototype, 'fade')
      .mockReturnValue(undefined)
    const before = getData()
    update((data) => ({
      ...data,
      setup: {
        ...data.setup,
        source: 'bells',
        warmup: 0,
        ambienceVideo: null,
        ambience: { birds: 30, rain: 60 },
      },
    }))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Begin' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Volume' }))
    const popup = await screen.findByRole('dialog')
    const mixer = within(popup).getByRole('group', { name: 'Sound mixer' })
    expect(
      within(mixer)
        .getAllByRole('slider')
        .map((s) => s.getAttribute('aria-label')),
    ).toEqual(['Birds volume', 'Rain volume'])
    expect(
      within(popup).queryByRole('slider', { name: 'Video volume' }),
    ).toBeNull()
    fireEvent.change(
      within(mixer).getByRole('slider', { name: 'Rain volume' }),
      { target: { value: '80' } },
    )
    expect(set).toHaveBeenLastCalledWith({ birds: 30, rain: 80 })
    expect(getData().setup.ambience).toEqual({ birds: 30, rain: 80 })
    // Unmounting stops the player, which needs the mocks still in place.
    cleanup()
    update(() => before)
    set.mockRestore()
    fade.mockRestore()
    play.mockRestore()
    vi.unstubAllGlobals()
  })

  it('orders the sit buttons Volume, Pause, End, with no Pause while settling', async () => {
    // The first bell rings at once, and jsdom has no audio playback.
    const play = vi
      .spyOn(HTMLMediaElement.prototype, 'play')
      .mockResolvedValue(undefined)
    act(() => {
      update((data) => ({ ...data, setup: { ...data.setup, warmup: 10 } }))
    })
    const { unmount } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Begin' }))
    await screen.findByRole('button', { name: 'Volume' })
    expect(runButtons()).toEqual(['Volume', 'End'])
    unmount()
    act(() => {
      update((data) => ({ ...data, setup: { ...data.setup, warmup: 0 } }))
    })
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Begin' }))
    await screen.findByRole('button', { name: 'Volume' })
    expect(runButtons()).toEqual(['Volume', 'PauseResume', 'End'])
    play.mockRestore()
  })

  it('shows only the picked video until Change', async () => {
    const before = getData()
    update((data) => ({
      ...data,
      videos: [
        testVideo('aaaaaaaaaaa', 'First'),
        testVideo('bbbbbbbbbbb', 'Second'),
      ],
      setup: { ...data.setup, source: 'video', videoId: 'aaaaaaaaaaa' },
    }))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Adjust/ }))
    expect(await screen.findByRole('radio', { name: /^First/ })).toBeTruthy()
    expect(screen.queryByRole('radio', { name: /^Second/ })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Change' }))
    expect(screen.getByRole('radio', { name: /^Second/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('radio', { name: /^Second/ })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Change' }))
    fireEvent.click(screen.getByRole('radio', { name: /^Second/ }))
    expect(getData().setup.videoId).toBe('bbbbbbbbbbb')
    expect(screen.queryByRole('radio', { name: /^First/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Change' })).toBeTruthy()
    // The picked video's volume sits under it, as for a background video.
    fireEvent.change(screen.getByRole('slider', { name: 'Video volume' }), {
      target: { value: '30' },
    })
    expect(getData().setup.videoVolume).toBe(30)
    update(() => before)
  })

  it('copies a video URL and marks it for bells from its options', async () => {
    const before = getData()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
    update((data) => ({ ...data, videos: [testVideo('dQw4w9WgXcQ', 'Rain')] }))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Library' }))
    fireEvent.click(
      await screen.findByRole('button', { name: 'Options for Rain' }),
    )
    const popup = await screen.findByRole('dialog')
    const open = within(popup).getByRole('link', { name: 'Open URL' })
    expect(open.getAttribute('href')).toBe(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    )
    expect(open.getAttribute('target')).toBe('_blank')
    fireEvent.click(within(popup).getByRole('button', { name: 'Copy URL' }))
    expect(writeText).toHaveBeenCalledWith(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    )
    expect(
      await within(popup).findByRole('button', { name: 'Copied' }),
    ).toBeTruthy()
    // The whole row toggles the switch, not only the switch itself.
    fireEvent.click(within(popup).getByText('Use with bells'))
    expect(getData().videos[0]?.bells).toBe(true)
    update(() => before)
    Reflect.deleteProperty(navigator, 'clipboard')
  })

  it('offers Copy URL only where the browser has a clipboard', async () => {
    const before = getData()
    update((data) => ({ ...data, videos: [testVideo('dQw4w9WgXcQ', 'Rain')] }))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Library' }))
    fireEvent.click(
      await screen.findByRole('button', { name: 'Options for Rain' }),
    )
    const popup = await screen.findByRole('dialog')
    expect(within(popup).getByRole('link', { name: 'Open URL' })).toBeTruthy()
    expect(within(popup).queryByRole('button', { name: 'Copy URL' })).toBe(null)
    update(() => before)
  })

  it('turns off the same closing bell from the bell options', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Adjust/ }))
    fireEvent.click(
      await screen.findByRole('button', { name: /^Session settings/ }),
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Bell options' }))
    const same = await screen.findByRole<HTMLInputElement>('switch', {
      name: 'Same closing bell',
    })
    expect(same.checked).toBe(true)
    // The whole row toggles it, as in a video's options.
    fireEvent.click(screen.getByText('Same closing bell'))
    expect(same.checked).toBe(false)
    fireEvent.click(same)
    expect(same.checked).toBe(true)
  })

  it('sums up each Configure row with its own settings only', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Adjust/ }))
    expect(
      await screen.findByRole('button', { name: /^Sound mixer\s*Off$/ }),
    ).toBeTruthy()
    update((data) => ({
      ...data,
      setup: { ...data.setup, ambience: { birds: 50 } },
    }))
    expect(
      await screen.findByRole('button', { name: /^Sound mixer\s*Birds$/ }),
    ).toBeTruthy()
    expect(
      screen.getByRole('button', { name: /^Session settings/ }).textContent,
    ).not.toContain('Birds')
    update((data) => ({ ...data, setup: { ...data.setup, ambience: {} } }))
  })

  it('shows no background video once the picked one cannot play', async () => {
    const before = getData()
    act(() => {
      update((data) => ({
        ...data,
        videos: [{ ...testVideo('dQw4w9WgXcQ', 'Rain'), bells: true }],
        setup: {
          ...data.setup,
          source: 'bells',
          ambienceVideo: { id: 'dQw4w9WgXcQ', volume: 40, fade: true },
        },
      }))
    })
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Adjust/ }))
    expect(
      await screen.findByRole('button', { name: /^Background video\s*Rain$/ }),
    ).toBeTruthy()
    act(() => {
      updateVideo('dQw4w9WgXcQ', (v) => ({ ...v, unavailable: true }))
    })
    expect(
      await screen.findByRole('button', { name: /^Background video\s*None$/ }),
    ).toBeTruthy()
    act(() => {
      update(() => before)
    })
  })

  it('opens the Sound mixer from its own row', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Adjust/ }))
    fireEvent.click(await screen.findByRole('button', { name: /^Sound mixer/ }))
    const birds = await screen.findByRole('checkbox', { name: 'Birds' })
    const off = screen.getByRole<HTMLInputElement>('checkbox', { name: 'Off' })
    expect(screen.getAllByRole('checkbox')[0]).toBe(off)
    expect(off.checked).toBe(true)
    // Volumes and Play show under their own heading only while a sound is on.
    expect(screen.queryByRole('heading', { name: 'Volume' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Play' })).toBeNull()
    fireEvent.click(birds)
    expect(off.checked).toBe(false)
    expect(screen.getByRole('heading', { name: 'Volume' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy()
    expect(screen.getByRole('slider', { name: 'Birds volume' })).toBeTruthy()
    fireEvent.click(off)
    expect(
      screen.getByRole<HTMLInputElement>('checkbox', { name: 'Birds' }).checked,
    ).toBe(false)
    expect(off.checked).toBe(true)
    expect(screen.queryByRole('heading', { name: 'Volume' })).toBeNull()
  })

  it('closes the sheet on Save without beginning', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Adjust/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('button', { name: 'Begin' })).toBeTruthy()
  })

  it('saves a preset and shows it picked on the menu', async () => {
    update((data) => ({
      ...data,
      setup: { ...data.setup, minutes: 33 },
    }))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Adjust/ }))
    fireEvent.click(
      await screen.findByRole('button', { name: /^Session settings/ }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Save as preset' }))
    const dialog = await screen.findByRole('dialog', { name: 'Save as preset' })
    expect(dialog.textContent).toContain('33 min')
    fireEvent.change(screen.getByRole('textbox', { name: 'Preset name' }), {
      target: { value: 'Evening' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

    // Back on the menu, with the new preset picked.
    const picked = await screen.findByRole<HTMLInputElement>('radio', {
      name: 'Evening',
    })
    expect(picked.checked).toBe(true)
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull()
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Save as preset' }),
      ).toBeNull(),
    )
  })

  it('keeps Custom picked when the length changes', async () => {
    update((data) => ({
      ...data,
      setup: { ...data.setup, minutes: 20, offsets: [0, 300, 1200] },
    }))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Adjust/ }))
    fireEvent.click(
      await screen.findByRole('button', { name: /^Session settings/ }),
    )
    fireEvent.click(screen.getByRole('button', { name: '30m' }))

    await waitFor(() =>
      expect(
        screen.getByRole<HTMLInputElement>('radio', { name: /^Custom/ })
          .checked,
      ).toBe(true),
    )
    expect(
      screen.getAllByRole('button', { name: / at 0:00$| at 30:00$/ }),
    ).toHaveLength(2)
  })
})
