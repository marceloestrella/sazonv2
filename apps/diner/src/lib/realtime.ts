import { io, type Socket } from 'socket.io-client'

// Live connection to the table (socket.io namespace /diner on the sazonv2
// backend). Every message is acknowledged by the server with
// { ok: true, data } or { ok: false, error }; invoke() turns the second into
// a thrown Error so callers can show what went wrong.

type Ack = { ok: true; data?: unknown } | { ok: false; error: string; status?: number }

export class TableActionError extends Error {
  readonly status?: number
  constructor(message: string, status?: number) {
    super(message)
    this.status = status
  }
}

let socket: Socket | null = null
let reconnectedHandler: (() => void | Promise<void>) | null = null

export function getConnection(): Socket {
  if (!socket) {
    socket = io('/diner', {
      // Default transports (polling, then upgrade): the web server in front
      // of the backend proxies socket.io as long-polling only.
      autoConnect: false,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 30000,
    })
    // After a dropped connection the server no longer knows which table this
    // socket belongs to: the handler joins it again.
    socket.io.on('reconnect', () => {
      void reconnectedHandler?.()
    })
  }
  return socket
}

export function isConnected(): boolean {
  return getConnection().connected
}

export async function startConnection(): Promise<void> {
  const conn = getConnection()
  if (conn.connected) return
  await new Promise<void>((resolve, reject) => {
    const onConnect = () => {
      conn.off('connect_error', onError)
      resolve()
    }
    const onError = (err: Error) => {
      conn.off('connect', onConnect)
      reject(err)
    }
    conn.once('connect', onConnect)
    conn.once('connect_error', onError)
    conn.connect()
  })
}

export function stopConnection() {
  socket?.disconnect()
}

export async function invoke<T = unknown>(event: string, ...args: unknown[]): Promise<T> {
  const ack = (await getConnection().timeout(15000).emitWithAck(event, ...args)) as Ack
  if (!ack.ok) throw new TableActionError(ack.error, ack.status)
  return ack.data as T
}

export function setReconnectedHandler(handler: (() => void | Promise<void>) | null) {
  reconnectedHandler = handler
}
