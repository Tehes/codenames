/* --------------------------------------------------------------------------------------------------
Imports
---------------------------------------------------------------------------------------------------*/

import { AUTO_RELOAD_ON_SW_UPDATE, USE_SERVICE_WORKER } from "./service-worker-config.js";
import { initServiceWorker } from "./service-worker-manager.js";
import { createQRCode } from "./qr.js";
import { deal, play, view } from "./game.js";
import { connectRoom } from "./room.js";
import wordList from "../data/words.json" with { type: "json" };

/* --------------------------------------------------------------------------------------------------
Variables
---------------------------------------------------------------------------------------------------*/

const colorCodes = {
	blue: "0",
	red: "1",
	neutral: "2",
	black: "3",
	green: "4",
};

let game;
let state;
let room;
let invites;
let waiting = false;
let showInvites = false;
let solving = false;

/* --------------------------------------------------------------------------------------------------
DOM references
---------------------------------------------------------------------------------------------------*/

const logo = document.querySelector("h1");
const gameGrid = document.querySelector("#GameGrid");
const cards = [...gameGrid.querySelectorAll(".card")];
const modeSwitch = document.querySelector("#modeSwitch");
const normalRadio = document.querySelector("#optionNormal");
const coopRadio = document.querySelector("#optionCoop");
const playerSwitch = document.querySelector("#playerSwitch");
const leftRadio = document.querySelector("#optionLeft");
const rightRadio = document.querySelector("#optionRight");
const scoreLeft = document.querySelector("#scoreLeft");
const scoreRight = document.querySelector("#scoreRight");
const leftCounter = scoreLeft.querySelector("span");
const rightCounter = scoreRight.querySelector("span");
const modal = document.querySelector("#modal");

const localButton = document.querySelector("#local");
const liveButton = document.querySelector("#live");
const info = document.querySelector("#info");
const codes = document.querySelector("#codes");
const showBoard = document.querySelector("#showBoard");
const showCodes = document.querySelector("#showCodes");

/* --------------------------------------------------------------------------------------------------
Rendering
---------------------------------------------------------------------------------------------------*/

function render(next) {
	const finished = next.result && !state?.result;
	solving = Boolean(finished);
	state = next;
	const coop = state.mode === "cooperative";
	normalRadio.checked = !coop;
	coopRadio.checked = coop;
	playerSwitch.classList.toggle("hidden", !coop);
	leftRadio.checked = state.active === "left";
	rightRadio.checked = state.active === "right";
	scoreLeft.className = coop ? "teams green" : "teams blue";
	scoreRight.className = coop ? "teams green" : "teams red";
	scoreLeft.firstChild.textContent = coop ? "Punkte: " : "Team Blau: ";
	scoreRight.firstChild.textContent = coop ? "Zeitmarker: " : "Team Rot: ";
	leftCounter.textContent = state.revealed.filter((color) => color === (coop ? "green" : "blue")).length;
	rightCounter.textContent = coop ? state.tokens : state.revealed.filter((color) => color === "red").length;

	cards.forEach((card, i) => {
		const color = state.revealed[i];
		card.className = color ? `card ${color}` : "card";
		card.textContent = !color || color === "neutral-border" ? state.words[i] : "";
	});
	if (finished) {
		// Let the last reveal finish before showing the solution.
		setTimeout(() => {
			if (next === state) {
				solving = false;
				alert(state.result);
				solve();
			}
		}, 500);
	} else if (state.result) {
		solve();
	}
}

function solve() {
	const colors = game?.maps.both ?? state.colors;
	cards.forEach((card, i) => {
		if (colors) {
			card.classList.add(colors[i]);
		}
		card.textContent = state.words[i];
	});
}

function showPanel(message = "") {
	modal.classList.remove("invisible");
	codes.replaceChildren();
	localButton.disabled = !room && !waiting;
	liveButton.disabled = !localButton.disabled;
	showBoard.hidden = waiting;
	info.textContent = message ||
		(room ? "Wörter und Farben auf dem Handy · Einmal scannen" : "Farben auf dem Handy · Offline spielbar");
	if (waiting) {
		return;
	}
	showInvites = true;
	for (const [side, value] of Object.entries(invites ?? game.maps)) {
		const box = document.createElement("div");
		box.className = "qrcode";
		if (side !== "both") {
			box.textContent = side === "left" ? "Links" : "Rechts";
		}
		const url = room
			? new URL(`./spymaster.html#${history.state.board.code}.${value}`, location.href).href
			: `https://tehes.github.io/codenames/spymaster.html?color=${
				value.map((color) => colorCodes[color]).join("")
			}&player=${state.starter}`;
		box.appendChild(createQRCode(url));
		codes.appendChild(box);
	}
}

function closePanel() {
	if (!waiting) {
		showInvites = false;
		modal.classList.add("invisible");
		codes.replaceChildren();
	}
}

/* --------------------------------------------------------------------------------------------------
Local games and connected rooms
---------------------------------------------------------------------------------------------------*/

function startLocal(mode, message) {
	const keepDeal = waiting && game;
	room?.leave();
	room = null;
	invites = null;
	waiting = false;
	showCodes.hidden = true;
	if (history.state?.board) {
		history.replaceState(null, "");
	}
	if (!keepDeal) {
		game = deal(mode, wordList, state?.words);
	}
	render(view(game, "board"));
	showPanel(message);
}

function startLive(session) {
	const mode = state?.mode ?? "competitive";

	room = connectRoom({
		session,
		mode,
		onStatus(message) {
			waiting = true;
			showPanel(message);
		},
		onState(message) {
			if (!invites) {
				history.replaceState({ board: message.session }, "");
				game = null;
				showCodes.hidden = false;
			}
			const changedMode = state && state.mode !== message.state.mode;
			waiting = false;
			invites = message.invites;
			render(message.state);
			if (showInvites || changedMode) {
				showPanel();
			} else {
				closePanel();
			}
		},
		onEnd(message) {
			startLocal(state?.mode ?? mode, message);
		},
	});
}

function act(action) {
	if (waiting) {
		return;
	}
	if (room) {
		room.send(action);
	} else if (action.type === "deal") {
		startLocal(action.mode);
	} else if (play(game, action)) {
		render(view(game, "board"));
	}
}

function reset() {
	act({ type: "deal", mode: state.mode });
}

function init() {
	initServiceWorker({
		useServiceWorker: USE_SERVICE_WORKER,
		autoReloadOnSwUpdate: AUTO_RELOAD_ON_SW_UPDATE,
	});

	logo.addEventListener("click", reset);
	modeSwitch.addEventListener("change", () => {
		act({ type: "deal", mode: coopRadio.checked ? "cooperative" : "competitive" });
	});
	playerSwitch.addEventListener("change", () => act({ type: "switch" }));
	gameGrid.addEventListener("click", (event) => {
		const index = cards.indexOf(event.target);
		if (index < 0 || showInvites || waiting || solving) {
			return;
		}
		if (state.result) {
			reset();
		} else {
			act({ type: "reveal", index });
		}
	});
	modal.addEventListener("click", (event) => {
		if (event.target === modal || codes.contains(event.target) || event.target === showBoard) {
			closePanel();
		}
	});
	showCodes.addEventListener("click", () => showPanel());
	liveButton.addEventListener("click", () => startLive());
	localButton.addEventListener("click", () => {
		if (!invites || confirm("Live-Spiel verlassen und eine neue lokale Runde starten?")) {
			startLocal(state?.mode ?? "competitive");
		}
	});

	if (history.state?.board) {
		startLive(history.state.board);
	} else {
		startLocal("competitive");
	}
}

globalThis.codenames = { init, solve };
globalThis.codenames.init();
