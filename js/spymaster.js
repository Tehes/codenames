import { AUTO_RELOAD_ON_SW_UPDATE, USE_SERVICE_WORKER } from "./service-worker-config.js";
import { initServiceWorker } from "./service-worker-manager.js";
import { connectRoom } from "./room.js";

const colors = ["blue", "red", "neutral", "black", "green"];
const names = { left: "Links", right: "Rechts", blue: "Team Blau", red: "Team Rot" };
const grid = document.querySelector("#GameGrid");
const cards = grid.querySelectorAll(".card");
const heading = document.querySelector("h1");
const endTurn = document.querySelector("#endTurn");
const status = document.querySelector("#status");
const invitation = /^#[a-f0-9]{16}\.[a-f0-9-]{36}$/;

function render({ state, role, canEndTurn }) {
	grid.classList.remove("hidden");
	endTurn.hidden = !canEndTurn;
	heading.textContent = role === "both" ? `${names[state.starter]} beginnt` : `Deine Karte · ${names[role]}`;
	status.textContent = state.result ||
		(state.active ? `${names[state.active]} gibt Hinweise · Zeitmarker: ${state.tokens}` : "Live");
	cards.forEach((card, i) => {
		const revealed = state.revealed[i];
		const partial = revealed === "neutral-border";
		card.textContent = state.words[i];
		card.className = `card ${state.colors[i]}`;
		card.classList.toggle("marked", partial && state.misses[i] !== role);
		card.classList.toggle("done", partial ? state.misses[i] === role : Boolean(revealed));
	});
}

function showStatus(message) {
	grid.classList.add("hidden");
	endTurn.hidden = true;
	heading.textContent = "Codekarte";
	status.hidden = false;
	status.textContent = message;
}

function init() {
	initServiceWorker({
		useServiceWorker: USE_SERVICE_WORKER,
		autoReloadOnSwUpdate: AUTO_RELOAD_ON_SW_UPDATE,
	});

	const params = new URLSearchParams(location.search);
	const map = params.get("color");
	if (/^[0-4]{25}$/.test(map)) {
		cards.forEach((card, i) => card.classList.add(colors[map[i]]));
		heading.textContent = `${names[params.get("player")]} beginnt`;
		return;
	}

	let session = history.state?.spy;
	// Scanning another invitation in the same tab can be a fragment-only navigation.
	globalThis.addEventListener("hashchange", () => {
		if (invitation.test(location.hash)) {
			location.reload();
		}
	});
	if (invitation.test(location.hash)) {
		const [code, token] = location.hash.slice(1).split(".");
		session = { code, token };
		history.replaceState({ spy: session }, "", location.pathname);
	}
	if (!session) {
		showStatus("Bitte scanne den QR-Code am Spielbrett.");
		return;
	}
	document.body.classList.add("live");
	const room = connectRoom({ session, onState: render, onStatus: showStatus, onEnd: showStatus });
	endTurn.addEventListener("click", () => room.send({ type: "switch" }));
}

globalThis.spymaster = { init };
globalThis.spymaster.init();
