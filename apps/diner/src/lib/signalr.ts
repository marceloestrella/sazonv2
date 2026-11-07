import * as signalR from '@microsoft/signalr'

export function createSignalRConnection(
  url: string,
  options?: signalR.IHttpConnectionOptions,
): signalR.HubConnection {
  const builder = new signalR.HubConnectionBuilder()
  const configured = options ? builder.withUrl(url, options) : builder.withUrl(url)
  return configured
    .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
    .configureLogging(signalR.LogLevel.Warning)
    .build()
}

let _connection: signalR.HubConnection | null = null
let _startPromise: Promise<void> | null = null
let _reconnectedHandler: (() => void | Promise<void>) | null = null
let _reconnectedRegistered = false

export function getConnection(): signalR.HubConnection {
  if (!_connection) {
    _connection = createSignalRConnection('/hubs/table')
  }
  if (!_reconnectedRegistered) {
    _connection.onreconnected(() => {
      void _reconnectedHandler?.()
    })
    _reconnectedRegistered = true
  }
  return _connection
}

export async function startConnection(): Promise<void> {
  const conn = getConnection()
  if (conn.state === signalR.HubConnectionState.Connected) return
  if (conn.state !== signalR.HubConnectionState.Disconnected) {
    if (_startPromise) await _startPromise
    return
  }

  if (!_startPromise) {
    _startPromise = conn.start().finally(() => {
      _startPromise = null
    })
  }

  await _startPromise
}

export function setReconnectedHandler(handler: (() => void | Promise<void>) | null) {
  _reconnectedHandler = handler
}

export { signalR }
