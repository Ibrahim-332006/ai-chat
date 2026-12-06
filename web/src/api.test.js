// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { regenerateStream, sendMessageStream } from './api'
const encoder = new TextEncoder()

// Builds a fetch Response whose body streams the given chunks
function streamResponse(chunks) {
  const body = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
      controller.close()
    },
  })
  return { ok: true, status: 200, body }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('sendMessageStream', () => {
  it('calls onText for each text event and stops at done', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        streamResponse([
          'event: text\ndata: {"text":"Hel"}\n\n',
          'event: text\ndata: {"text":"lo"}\n\nevent: done\ndata: {}\n\n',
        ]),
      ),
    )
    const onText = vi.fn()

    await sendMessageStream('abc', 'hi', onText)

    expect(onText.mock.calls.map((c) => c[0])).toEqual(['Hel', 'lo'])
  })

  it('handles an event split across two chunks and ignores heartbeats', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        streamResponse([
          ': ping\n\nevent: text\ndata: {"te',
          'xt":"split"}\n\nevent: done\ndata: {}\n\n',
        ]),
      ),
    )
    const onText = vi.fn()

    await sendMessageStream('abc', 'hi', onText)

    expect(onText).toHaveBeenCalledTimes(1)
    expect(onText).toHaveBeenCalledWith('split')
  })

  it('throws when the server sends an error event', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          streamResponse(['event: error\ndata: {"message":"AI service error"}\n\n']),
        ),
    )

    await expect(sendMessageStream('abc', 'hi', vi.fn())).rejects.toThrow('AI service error')
  })

  it('throws the server message when the response is not ok', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        json: async () => ({ error: 'conversation not found' }),
      }),
    )

    await expect(sendMessageStream('nope', 'hi', vi.fn())).rejects.toThrow(
      'conversation not found',
    )
  })

  it('rejects with AbortError when the signal is aborted mid-stream', async () => {
    // Like a real fetch: aborting the signal makes the response body fail
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url, { signal }) => {
        const body = new ReadableStream({
          start(controller) {
            controller.enqueue(encoder.encode('event: text\ndata: {"text":"a"}\n\n'))
            signal.addEventListener('abort', () =>
              controller.error(new DOMException('Aborted', 'AbortError')),
            )
          },
        })
        return { ok: true, status: 200, body }
      }),
    )
    const onText = vi.fn()
    const controller = new AbortController()

    const promise = sendMessageStream('abc', 'hi', onText, controller.signal)
    await vi.waitFor(() => expect(onText).toHaveBeenCalledWith('a'))
    controller.abort()

    await expect(promise).rejects.toMatchObject({ name: 'AbortError' })
  })
})

describe('regenerateStream', () => {
  it('sends an empty body to regenerate, and the message to edit', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(async () => streamResponse(['event: done\ndata: {}\n\n']))
    vi.stubGlobal('fetch', fetchMock)

    await regenerateStream('abc', undefined, vi.fn())
    await regenerateStream('abc', 'new text', vi.fn())

    const [firstUrl, firstOptions] = fetchMock.mock.calls[0]
    expect(firstUrl).toBe('/api/conversations/abc/regenerate/stream')
    expect(firstOptions.body).toBe('{}')
    expect(fetchMock.mock.calls[1][1].body).toBe('{"message":"new text"}')
  })
})