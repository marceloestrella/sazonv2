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

interface JoinParams {
  qrToken: string
  guestId: number
}

// Last table the socket was bound to. Every (re)connection joins it again,
// because the server forgets the table of a socket that dropped.
let joinParams: JoinParams | null = null
// Resolves once the join that follows a connection has finished (or failed).
let ready: Promise<void> = Promise.resolve()
let joinedThisConnection = false

const CONNECT_TIMEOUT_MS = 8000

export function setJoinParams(params: JoinParams | null) {
  if (!params || !joinParams || joinParams.qrToken !== params.qrToken || joinParams.guestId !== params.guestId) {
    joinedThisConnection = false
  }
  joinParams = params
}

export function hasJoinedCurrentConnection(params: JoinParams): boolean {
  return (
    joinedThisConnection &&
    !!socket?.connected &&
    joinParams?.qrToken === params.qrToken &&
    joinParams?.guestId === params.guestId
  )
}

async function rawEmit<T = unknown>(event: string, args: unknown[]): Promise<T> {
  const ack = (await getConnection().timeout(15000).emitWithAck(event, ...args)) as Ack
  if (!ack.ok) throw new TableActionError(ack.error, ack.status)
  return ack.data as T
}

async function joinNow(announce: boolean): Promise<void> {
  if (!joinParams) return
  await rawEmit('JoinTableGroup', [{ ...joinParams, announce }])
  joinedThisConnection = true
}

export function getConnection(): Socket {
  if (!socket) {
    socket = io('/diner', {
      // Default transports (polling, then upgrade): the web server in front
      // of the backend proxies socket.io as long-polling only.
      autoConnect: false,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 30000,
    })
    // Fires on the first connection and on every reconnection: join the table
    // again so actions are not answered with "session ended".
    socket.on('connect', () => {
      joinedThisConnection = false
      ready = joinParams
        ? joinNow(false).catch((err) => {
            console.warn('[Mesa] no se pudo unir a la mesa —', err)
          })
        : Promise.resolve()
    })
    socket.on('disconnect', () => {
      joinedThisConnection = false
    })
    // The handler re-syncs cart and guests after a dropped connection.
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
  joinParams = null
  joinedThisConnection = false
  ready = Promise.resolve()
  socket?.disconnect()
}

// Waits (up to 8 s) for the socket to be connected, kicking it if idle.
async function waitConnected(): Promise<void> {
  const conn = getConnection()
  if (conn.connected) return
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      conn.off('connect', onConnect)
      reject(new TableActionError('Sin conexión con la mesa'))
    }, CONNECT_TIMEOUT_MS)
    const onConnect = () => {
      clearTimeout(timer)
      resolve()
    }
    conn.once('connect', onConnect)
    if (!conn.active) conn.connect()
  })
}

export async function invoke<T = unknown>(event: string, ...args: unknown[]): Promise<T> {
  if (event === 'JoinTableGroup') {
    await waitConnected()
    return rawEmit<T>(event, args)
  }
  await waitConnected()
  await ready
  try {
    return await rawEmit<T>(event, args)
  } catch (err) {
    if (err instanceof TableActionError && err.status === 410 && joinParams) {
      // The server lost the table of this socket: join again and retry once.
      await waitConnected()
      await joinNow(false)
      return rawEmit<T>(event, args)
    }
    throw err
  }
}

// Message to show for a failed table action: the server's own text for a
// client error (4xx), the fallback (connection problem) otherwise.
export function actionErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof TableActionError && err.status !== undefined && err.status >= 400 && err.status < 500) {
    return err.message
  }
  return fallback
}

export function setReconnectedHandler(handler: (() => void | Promise<void>) | null) {
  reconnectedHandler = handler
}
