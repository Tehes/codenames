const local = ["127.0.0.1", "localhost"].includes(location.hostname);
const endpoint = local ? "ws://127.0.0.1:8787" : "wss://codenames.tehes.workers.dev";

export function connectRoom({ session, mode, onState, onStatus, onEnd }) {
	let socket;
	let heartbeat;
	let deadline;
	let reconnect;
	let attempts = 0;
	let revision;

	function disconnect({ end = false } = {}) {
		document.removeEventListener("visibilitychange", checkConnection);
		clearInterval(heartbeat);
		heartbeat = null;
		clearTimeout(deadline);
		clearTimeout(reconnect);
		if (end && socket?.readyState === WebSocket.OPEN) {
			// A move in flight can make the first end request stale.
			socket.onmessage = ({ data }) => {
				if (data !== "pong") {
					revision = JSON.parse(data).revision;
					send({ type: "end" });
				}
			};
			socket.onclose = () => disconnect();
			deadline = setTimeout(disconnect, 5000);
			send({ type: "end" });
			return;
		}
		if (socket) {
			socket.onopen = socket.onmessage = socket.onclose = null;
			socket.close();
			socket = null;
		}
	}

	function retry() {
		disconnect();
		if (!session) {
			onEnd("Live ist nicht erreichbar.");
			return;
		}
		onStatus("Verbindung unterbrochen. Verbinde erneut …");
		reconnect = setTimeout(open, Math.min(1000 * 2 ** attempts++, 15000));
	}

	function ping() {
		if (socket?.readyState === WebSocket.OPEN) {
			socket.send("ping");
			clearTimeout(deadline);
			deadline = setTimeout(retry, 9000);
		}
	}

	// A phone may have lost its connection while the screen was locked.
	function checkConnection() {
		if (!document.hidden) {
			ping();
		}
	}

	function open() {
		disconnect();
		try {
			socket = new WebSocket(`${endpoint}/${session?.code ?? "new"}`);
		} catch (error) {
			console.warn("Could not open room connection", error);
			// Let the caller store the connection before reporting a failed start.
			queueMicrotask(retry);
			return;
		}
		deadline = setTimeout(retry, session ? 12000 : 5000);
		socket.onopen = () => {
			socket.send(JSON.stringify(session ? { type: "join", token: session.token } : { type: "create", mode }));
		};
		socket.onmessage = ({ data }) => {
			clearTimeout(deadline);
			if (data === "pong") {
				return;
			}
			const message = JSON.parse(data);
			session ??= message.session;
			revision = message.revision;
			attempts = 0;
			if (!heartbeat) {
				heartbeat = setInterval(ping, 25000);
				document.addEventListener("visibilitychange", checkConnection);
			}
			onState(message);
		};
		socket.onclose = ({ code, reason }) => {
			if (code === 4000) {
				disconnect();
				onEnd(reason);
			} else {
				retry();
			}
		};
	}

	function send(action) {
		if (socket?.readyState === WebSocket.OPEN) {
			socket.send(JSON.stringify({ ...action, revision }));
		}
	}

	onStatus("Verbinde …");
	open();
	return { send, disconnect };
}
