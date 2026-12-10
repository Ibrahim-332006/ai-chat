// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Camera from './Camera'

// jsdom has no camera, so each test gives navigator its own mediaDevices
function mockCamera(mediaDevices) {
  Object.defineProperty(navigator, 'mediaDevices', { value: mediaDevices, configurable: true })
}

afterEach(() => {
  cleanup()
  delete navigator.mediaDevices
  vi.restoreAllMocks()
})

describe('Camera', () => {
  it('asks for the camera and turns it off when closed', async () => {
    const stop = vi.fn()
    const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] })
    mockCamera({ getUserMedia })
    const onClose = vi.fn()
    const user = userEvent.setup()
    const { unmount } = render(<Camera onCapture={vi.fn()} onClose={onClose} />)

    expect(getUserMedia).toHaveBeenCalledWith(expect.objectContaining({ audio: false }))
    expect(screen.getByRole('button', { name: 'Capture' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalled()

    unmount()
    expect(stop).toHaveBeenCalled()
  })

  it('explains when camera permission is denied', async () => {
    const denied = Object.assign(new Error('denied'), { name: 'NotAllowedError' })
    mockCamera({ getUserMedia: vi.fn().mockRejectedValue(denied) })
    render(<Camera onCapture={vi.fn()} onClose={vi.fn()} />)

    expect(await screen.findByRole('alert')).toHaveTextContent(/permission was denied/i)
    expect(screen.getByRole('button', { name: 'Capture' })).toBeDisabled()
  })

  it('explains when the camera is not available on this page', () => {
    mockCamera(undefined)
    render(<Camera onCapture={vi.fn()} onClose={vi.fn()} />)

    expect(screen.getByRole('alert')).toHaveTextContent(/https or localhost/i)
  })
})
