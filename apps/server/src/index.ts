// Cloudflare Worker entry: one Durable Object per room code.
import { cryptoRng } from '@wasnt-me/engine';
import { getServerByName, routePartykitRequest, Server, type Connection, type WSMessage } from 'partyserver';
import { generateRoomCode } from './codes';
import { ROOM_CODE_RE, type ServerMessage } from './protocol';
import { RoomCore, type RoomSnapshot, type Transport } from './room';

export interface Env {
  Room: DurableObjectNamespace<RoomServer>;
  /** Optional comma-separated list of allowed web origins (e.g. https://wasntme.example). Unset = allow all. */
  ALLOWED_ORIGINS?: string;
}

const STORAGE_KEY = 'room';

export class RoomServer extends Server<Env> {
  // Keep sockets in memory (no hibernation): the room state lives in memory and timers use alarms.
  static override options = { hibernate: false };

  private core: RoomCore | null = null;

  private readonly transport: Transport = {
    send: (id, msg) => {
      try {
        this.getConnection(id)?.send(JSON.stringify(msg));
      } catch {
        // Socket already closing; the close handler will clean up.
      }
    },
    close: (id, code, reason) => {
      try {
        this.getConnection(id)?.close(code, reason);
      } catch {
        // Already closed.
      }
    },
    // Heavy work (Hindsight) runs in small steps between events and is persisted after each step.
    defer: (fn) => {
      setTimeout(() => {
        fn();
        void this.save();
      }, 0);
    },
  };

  override async onStart(): Promise<void> {
    // A snapshot is persisted after every change so a game survives the object being evicted
    // (e.g. everyone's phone screen locks at once).
    const snap = await this.ctx.storage.get<RoomSnapshot>(STORAGE_KEY);
    if (snap) this.core = RoomCore.restore(snap, Date.now(), this.transport, cryptoRng());
  }

  /** RPC from the Worker: initialise this room if it's free. */
  async claim(code: string): Promise<boolean> {
    if (this.core && !this.core.expired) return false;
    this.core = RoomCore.create(code, Date.now(), this.transport, cryptoRng());
    await this.save();
    return true;
  }

  override async onConnect(conn: Connection): Promise<void> {
    if (!this.core || this.core.expired) {
      const msg: ServerMessage = { type: 'error', code: 'ROOM_NOT_FOUND', message: "That room doesn't exist (or it expired)." };
      conn.send(JSON.stringify(msg));
      conn.close(4004, 'Room not found');
      return;
    }
    this.core.connect(conn.id, Date.now());
    await this.save();
  }

  override async onMessage(conn: Connection, message: WSMessage): Promise<void> {
    if (!this.core) return;
    if (typeof message !== 'string') {
      const msg: ServerMessage = { type: 'error', code: 'BAD_MESSAGE', message: 'Text messages only.' };
      conn.send(JSON.stringify(msg));
      return;
    }
    this.core.receive(conn.id, message, Date.now());
    await this.save();
  }

  override async onClose(conn: Connection): Promise<void> {
    if (!this.core) return;
    this.core.disconnect(conn.id, Date.now());
    await this.save();
  }

  override async onError(conn: Connection): Promise<void> {
    await this.onClose(conn);
  }

  override async onAlarm(): Promise<void> {
    if (!this.core) return;
    this.core.tick(Date.now());
    await this.save();
  }

  private async save(): Promise<void> {
    const core = this.core;
    if (!core) return;
    if (core.expired) {
      this.core = null;
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
      return;
    }
    if (core.takeDirty()) await this.ctx.storage.put(STORAGE_KEY, core.snapshot());
    const wake = core.nextWakeAt();
    if (wake === null) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(wake);
  }
}

function originAllowed(req: Request, env: Env): boolean {
  if (!env.ALLOWED_ORIGINS) return true;
  const origin = req.headers.get('Origin');
  if (!origin) return true;
  return env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).includes(origin);
}

function corsHeaders(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '*';
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGINS ? origin : '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(req: Request, env: Env, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(req, env) },
  });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (!originAllowed(req, env)) return new Response('Forbidden origin', { status: 403 });

    if (url.pathname === '/api/rooms') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(req, env) });
      if (req.method !== 'POST') return json(req, env, { error: 'Method not allowed' }, 405);
      const rng = cryptoRng();
      for (let attempt = 0; attempt < 12; attempt++) {
        const code = generateRoomCode(rng);
        const stub = await getServerByName(env.Room, code);
        if (await stub.claim(code)) return json(req, env, { code });
      }
      return json(req, env, { error: 'Could not find a free room code. Try again.' }, 503);
    }

    if (url.pathname === '/api/health') return json(req, env, { ok: true });

    const routed = await routePartykitRequest(req, env, {
      onBeforeConnect: (_req, lobby) => {
        if (!ROOM_CODE_RE.test(lobby.name)) return new Response('Bad room code', { status: 404 });
      },
    });
    return routed ?? new Response('Not found', { status: 404 });
  },
} satisfies ExportedHandler<Env>;
