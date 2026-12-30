/** Tiny helpers shared by API routes. */
export function json(data: any, init?: ResponseInit) {
  return Response.json(data, init)
}

export function bad(message: string, status = 400) {
  return Response.json({ error: message }, { status })
}

export async function readJson<T = any>(req: Request): Promise<T> {
  try { return (await req.json()) as T } catch { return {} as T }
}

/** Convert an async generator into a text/event-stream Response. */
export function sseResponse(gen: AsyncGenerator<string>, meta?: Record<string, any>) {
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: any) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`))
      try {
        if (meta) send(meta)
        for await (const chunk of gen) send({ delta: chunk })
        send({ done: true })
      } catch (err: any) {
        send({ error: err?.message || 'stream failed' })
      } finally {
        controller.close()
      }
    },
  })
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  })
}

export function originOf(req: Request) {
  const h = req.headers
  const host = h.get('x-forwarded-host') || h.get('host')
  const proto = h.get('x-forwarded-proto') || (host?.includes('localhost') ? 'http' : 'https')
  return `${proto}://${host}`
}
