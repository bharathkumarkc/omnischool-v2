import { Logger, OnModuleInit } from "@nestjs/common";
import {
  ConnectedSocket, MessageBody, OnGatewayConnection, OnGatewayDisconnect,
  SubscribeMessage, WebSocketGateway, WebSocketServer,
} from "@nestjs/websockets";
import { JwtService } from "@nestjs/jwt";
import type { Server, Socket } from "socket.io";
import { Rooms } from "./rooms";
import { RealtimeService } from "./realtime.service";
import type { JwtPayload } from "../../common/types";

/**
 * Single Socket.IO gateway for the whole API.
 *
 * Auth: JWT must be sent in `handshake.auth.token` OR the
 * `Authorization: Bearer <jwt>` header. Anonymous connections are
 * disconnected immediately.
 *
 * Rooms: clients can join only rooms they own — their own user room and
 * their tenant's school room are auto-joined; everything else has to be
 * subscribed via the explicit `subscribe` event with a server-side ACL.
 */
@WebSocketGateway({
  namespace: "/rt",
  cors: {
    origin: (process.env.API_CORS_ORIGINS ?? "")
      .split(",").map(s => s.trim()).filter(Boolean) || true,
    credentials: true,
  },
  transports: ["websocket"],
})
export class RealtimeGateway
  implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit
{
  private readonly log = new Logger("RealtimeGateway");

  @WebSocketServer() server!: Server;

  constructor(
    private readonly jwt: JwtService,
    private readonly realtime: RealtimeService,
  ) {}

  onModuleInit() {
    this.realtime.bind(this.server);
  }

  async handleConnection(client: Socket) {
    const token = this.extractToken(client);
    if (!token) {
      client.disconnect(true);
      return;
    }
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token, {
        secret: process.env.JWT_ACCESS_SECRET,
      });
    } catch {
      client.disconnect(true);
      return;
    }

    client.data.userId = payload.sub;
    client.data.schoolId = payload.schoolId;
    client.data.scopes = payload.scopes;
    client.data.roles = payload.roles;

    await client.join(Rooms.user(payload.sub));
    await client.join(Rooms.school(payload.schoolId));
    this.log.debug(`socket ${client.id} → user ${payload.sub}, school ${payload.schoolId}`);
  }

  handleDisconnect(client: Socket) {
    this.log.debug(`socket ${client.id} disconnected`);
  }

  /** Subscribe to a tenant-scoped room (e.g., a class doubt feed). */
  @SubscribeMessage("subscribe")
  async onSubscribe(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { kind: "doubts:class" | "vehicle"; id: string },
  ) {
    if (!body?.kind || !body.id) return { ok: false, error: "bad-request" };

    const allowed = await this.realtime.canSubscribe(client, body.kind, body.id);
    if (!allowed) return { ok: false, error: "forbidden" };

    const room = body.kind === "doubts:class"
      ? Rooms.doubtClass(body.id)
      : Rooms.vehicle(body.id);
    await client.join(room);
    return { ok: true, room };
  }

  @SubscribeMessage("unsubscribe")
  async onUnsubscribe(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { room: string },
  ) {
    if (!body?.room) return { ok: false };
    await client.leave(body.room);
    return { ok: true };
  }

  // ---- helpers -----------------------------------------------------------

  private extractToken(client: Socket): string | null {
    const fromAuth = (client.handshake.auth?.token ?? "") as string;
    if (fromAuth) return fromAuth;
    const header = client.handshake.headers["authorization"];
    if (typeof header === "string" && header.toLowerCase().startsWith("bearer ")) {
      return header.slice(7).trim();
    }
    return null;
  }
}
