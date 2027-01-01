const base = new URL(Deno.args[0] ?? "http://127.0.0.1:8787");
const headers = { Origin: "http://127.0.0.1:5500" };
const sockets = [];

function assert(condition, message) {
	if (!condition) {
		throw new Error(message);
	}
}

function connect(code, first) {
	const url = new URL(code, base);
	url.protocol = base.protocol === "https:" ? "wss:" : "ws:";
	const socket = new WebSocket(url, { headers });
	sockets.push(socket);
	const send = (data) => socket.send(JSON.stringify(data));
	const reader = new ReadableStream({
		start(controller) {
			socket.onopen = () => send(first);
			socket.onmessage = ({ data }) => controller.enqueue(JSON.parse(data));
			socket.onclose = ({ code }) => {
				controller.enqueue({ closed: code });
				controller.close();
			};
		},
	}).getReader();
	return {
		send,
		async next() {
			let timeout;
			try {
				const result = await Promise.race([
					reader.read(),
					new Promise((_, reject) => {
						timeout = setTimeout(() => reject(new Error("Missing Worker response")), 5000);
					}),
				]);
				return result.value;
			} finally {
				clearTimeout(timeout);
			}
		},
	};
}

async function testRoom() {
	const health = new URL("health", base);
	assert((await fetch(health)).status === 403, "Missing origin accepted");
	assert((await fetch(health, { headers })).ok, "Health check failed");
	const board = connect("new", { type: "create", mode: "competitive" });
	const first = await board.next();
	const { code, token } = first.session;
	const join = (token) => connect(code, { type: "join", token });
	assert(!first.state.colors && !first.state.maps, "Board received hidden colors");
	assert((await join("invalid").next()).closed === 4000, "Invalid token accepted");
	const phone = join(first.invites.both);
	const other = join(first.invites.both);
	const spy = await phone.next();
	assert(!spy.session && !spy.invites && !spy.state.maps, "Phone received credentials or maps");
	assert(!spy.canEndTurn, "Competitive phone can end turns");
	assert(JSON.stringify(spy) === JSON.stringify(await other.next()), "Different competitive maps");
	const index = spy.state.colors.indexOf("blue");
	const action = { type: "reveal", index, revision: first.revision };
	other.send(action);
	assert((await other.next()).closed === 4000, "Phone allowed to move");
	board.send(action);
	const moved = await board.next();
	assert(moved.state.revealed[index] === "blue" && (await phone.next()).state.revealed[index] === "blue", "Reveal");
	board.send({ ...action, index: (index + 1) % 25 });
	assert((await board.next()).revision === moved.revision, "Stale action accepted");
	const resume = join(token);
	assert(JSON.stringify(await resume.next()) === JSON.stringify(moved), "Reload lost state");
	resume.send({ type: "deal", mode: "competitive", revision: moved.revision });
	const next = await resume.next();
	assert(!next.state.words.some((word) => first.state.words.includes(word)), "Repeated words");
	assert(JSON.stringify(next.state.words) === JSON.stringify((await phone.next()).state.words), "Next round");
	resume.send({ type: "deal", mode: "cooperative", revision: next.revision });
	const coop = await resume.next();
	assert((await phone.next()).closed === 4000, "Old link still connected");
	assert((await join(first.invites.both).next()).closed === 4000, "Old link still usable");
	const phones = { left: join(coop.invites.left), right: join(coop.invites.right) };
	const left = await phones.left.next();
	const right = await phones.right.next();
	assert(left.role === "left" && right.role === "right" && !left.invites && !right.invites, "Wrong roles");
	assert(left.state.colors.filter((c, i) => c === "green" && right.state.colors[i] === c).length === 3, "Overlap");
	const side = coop.state.active === "left" ? left : right;
	const guesser = side === left ? right : left;
	assert(!side.canEndTurn && guesser.canEndTurn, "Wrong initial permissions");
	for (const type of ["reveal", "deal", "end", "switch"]) {
		const denied = join(coop.invites[type === "switch" ? side.role : guesser.role]);
		await denied.next();
		denied.send({ type, index: 0, mode: "competitive", revision: coop.revision });
		assert((await denied.next()).closed === 4000, `Unauthorized phone action: ${type}`);
	}
	resume.send({ type: "reveal", index: side.state.colors.indexOf("neutral"), revision: coop.revision });
	const miss = await resume.next();
	assert(miss.state.active !== side.role && miss.state.tokens === 8, "Coop turn");
	assert((await phones[side.role].next()).canEndTurn && !(await phones[guesser.role].next()).canEndTurn, "Miss");
	const endTurn = { type: "switch", revision: miss.revision };
	phones[side.role].send(endTurn);
	const switched = await resume.next();
	assert(switched.state.active === side.role && switched.state.tokens === 7, "Phone failed to end turn");
	const giver = await phones[side.role].next();
	const guessing = await phones[guesser.role].next();
	assert(!giver.canEndTurn && guessing.canEndTurn && guessing.state.tokens === 7, "Phone permissions after switch");
	phones[side.role].send(endTurn);
	resume.send(endTurn);
	assert((await phones[side.role].next()).revision === switched.revision, "Stale phone switch");
	assert((await resume.next()).revision === switched.revision, "Duplicate board switch");
	resume.send({ type: "reveal", index: side.state.colors.indexOf("black"), revision: switched.revision });
	const finished = await resume.next();
	assert(finished.state.result && !(await phones[guesser.role].next()).canEndTurn, "Turn allowed after game over");
	resume.send({ type: "end", revision: finished.revision });
	assert((await resume.next()).closed === 4000 && (await join(token).next()).closed === 4000, "Room still open");
	console.log("Room smoke test passed");
}

try {
	await testRoom();
} finally {
	for (const socket of sockets) {
		socket.close();
	}
}
