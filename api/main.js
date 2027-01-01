import { DurableObject } from "cloudflare:workers";
import wordsJson from "../data/words.json";
import { deal, play, view } from "../js/game.js";

const origins = new Set(["https://tehes.github.io", "http://127.0.0.1:5500", "http://localhost:5500"]);
const lifetime = 6 * 60 * 60 * 1000;
const wordList = JSON.parse(wordsJson);
const modes = ["competitive", "cooperative"];

export default {
	fetch(request, env) {
		const path = new URL(request.url).pathname;
		const origin = request.headers.get("Origin");
		if (!origins.has(origin)) {
			return new Response(null, { status: 403 });
		}
		if (request.method === "GET" && path === "/health") {
			return Response.json({ ok: true }, {
				headers: {
					"Access-Control-Allow-Origin": origin,
					"Vary": "Origin",
					"Cache-Control": "no-store",
				},
			});
		}
		if (request.headers.get("Upgrade") !== "websocket" || !/^\/(new|[a-f0-9]{16})$/.test(path)) {
			return new Response(null, { status: 400 });
		}
		const code = path === "/new" ? crypto.randomUUID().replaceAll("-", "").slice(0, 16) : path.slice(1);
		const headers = new Headers(request.headers);
		headers.set("X-Game-Code", code);
		return env.ROOMS.getByName(code).fetch(new Request(request, { headers }));
	},
};

function startRound(room, mode) {
	if (room.game?.mode !== mode) {
		// Changing modes invalidates old links, including when switching back.
		room.invites = mode === "competitive"
			? { both: crypto.randomUUID() }
			: { left: crypto.randomUUID(), right: crypto.randomUUID() };
	}
	room.game = deal(mode, wordList, room.game?.words);
}

function canEndTurn(room, token) {
	const { mode, active, result } = room.game;
	const guessingSide = active === "left" ? "right" : "left";
	return mode === "cooperative" && !result && room.invites[guessingSide] === token;
}

function sendState(socket, room) {
	const { token } = socket.deserializeAttachment();
	const board = token === room.host;
	const role = board ? "board" : Object.keys(room.invites).find((key) => room.invites[key] === token);
	if (!role) {
		socket.close(4000, "Codekarte ungültig. Bitte neu scannen.");
		return;
	}
	const data = { state: view(room.game, role), role, revision: room.revision };
	if (board) {
		data.session = { code: room.code, token };
		data.invites = room.invites;
	} else {
		data.canEndTurn = canEndTurn(room, token);
	}
	socket.send(JSON.stringify(data));
}

export class Room extends DurableObject {
	constructor(ctx, env) {
		super(ctx, env);
		ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
	}

	fetch(request) {
		const create = new URL(request.url).pathname === "/new";
		if (create && (this.ctx.storage.kv.get("room") || this.ctx.getWebSockets().length)) {
			return new Response(null, { status: 409 });
		}
		const [client, socket] = Object.values(new WebSocketPair());
		this.ctx.acceptWebSocket(socket);
		socket.serializeAttachment({ code: request.headers.get("X-Game-Code"), create, opened: Date.now() });
		return new Response(null, { status: 101, webSocket: client });
	}

	async webSocketMessage(socket, message) {
		let action;
		if (typeof message === "string" && message.length <= 512) {
			try {
				action = JSON.parse(message);
			} catch (error) {
				console.warn("Invalid room message", error.message);
			}
		}
		if (typeof action?.type !== "string") {
			socket.close(4000, "Ungültige Nachricht.");
			return;
		}
		const seat = socket.deserializeAttachment();
		const storage = this.ctx.storage;
		let room = storage.kv.get("room");
		if (
			seat.create && !room && action.type === "create" && modes.includes(action.mode) &&
			Date.now() - seat.opened < 60000
		) {
			room = { code: seat.code, host: crypto.randomUUID(), revision: 0 };
			startRound(room, action.mode);
			socket.serializeAttachment({ token: room.host });
		} else if (!room || room.expires <= Date.now()) {
			socket.close(4000, "Spiel nicht gefunden oder abgelaufen.");
			return;
		} else if (
			!seat.token && action.type === "join" && typeof action.token === "string" &&
			Date.now() - seat.opened < 60000
		) {
			socket.serializeAttachment({ token: action.token });
			sendState(socket, room);
			return;
		} else if (action.revision !== room.revision) {
			sendState(socket, room);
			return;
		} else if (seat.token !== room.host && !(action.type === "switch" && canEndTurn(room, seat.token))) {
			socket.close(4000, "Diese Aktion ist für deine Codekarte nicht verfügbar.");
			return;
		} else if (action.type === "end") {
			await this.end();
			return;
		} else if (action.type === "deal" && modes.includes(action.mode)) {
			startRound(room, action.mode);
		} else if (!play(room.game, action)) {
			sendState(socket, room);
			return;
		}

		room.revision++;
		room.expires = Date.now() + lifetime;
		storage.kv.put("room", room);
		for (const peer of this.ctx.getWebSockets()) {
			if (peer.readyState === WebSocket.OPEN && peer.deserializeAttachment().token) {
				sendState(peer, room);
			}
		}
		if (room.revision === 1) {
			await storage.setAlarm(room.expires);
		}
	}

	webSocketClose(socket) {
		if (socket.readyState === WebSocket.CLOSING) {
			socket.close(1000);
		}
	}

	webSocketError(socket) {
		socket.close(1011, "Verbindung unterbrochen");
	}

	async end() {
		for (const socket of this.ctx.getWebSockets()) {
			socket.close(4000, "Das Spiel wurde beendet.");
		}
		await this.ctx.storage.deleteAll();
	}

	async alarm() {
		const room = this.ctx.storage.kv.get("room");
		if (room && room.expires > Date.now()) {
			await this.ctx.storage.setAlarm(room.expires);
			return;
		}
		await this.end();
	}
}
