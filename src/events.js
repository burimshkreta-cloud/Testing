/** Server-sent events, grouped by channel ("staff" or one order's token). */
export function createEvents() {
  const channels = new Map();

  function subscribe(channel, req, res) {
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' });
    res.flushHeaders();
    res.write('retry: 3000\n\n');
    if (!channels.has(channel)) channels.set(channel, new Set());
    const clients = channels.get(channel);
    clients.add(res);
    const heartbeat = setInterval(() => res.write(': ping\n\n'), 25_000);
    req.on('close', () => {
      clearInterval(heartbeat);
      clients.delete(res);
      if (!clients.size) channels.delete(channel);
    });
  }

  function publish(channel, type) {
    for (const res of channels.get(channel) ?? []) res.write(`data: ${JSON.stringify({ type })}\n\n`);
  }

  return { subscribe, publish };
}
