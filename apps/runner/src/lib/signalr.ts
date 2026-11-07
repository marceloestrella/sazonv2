import {
  HubConnection,
  HubConnectionBuilder,
  HttpTransportType,
  LogLevel
} from "@microsoft/signalr";
import { getHubUrl } from "./config";

export function createStaffHubConnection(token: string): HubConnection {
  return new HubConnectionBuilder()
    .withUrl(getHubUrl("/hubs/staff"), {
      accessTokenFactory: () => token,
      skipNegotiation: true,
      transport: HttpTransportType.WebSockets
    })
    .withAutomaticReconnect()
    .configureLogging(LogLevel.Warning)
    .build();
}
