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

const start = document.querySelector("#start");
const board = document.querySelector("#board");
const menu = document.querySelector("#menu");
const menuLabel = menu.querySelector("span");
const actions = document.querySelector("#actions");
const resetButton = document.querySelector("#reset");
const result = document.querySelector("#result");
const resultTitle = result.querySelector("h2");
const resultReason = result.querySelector("p");
const resultScores = result.querySelectorAll(".teams");
const nextRound = document.querySelector("#nextRound");
const rules = document.querySelector("#rules");
const normalRules = document.querySelector("#normalRules");
const coopRules = document.querySelector("#coopRules");
const help = document.querySelector("#help");
const setup = document.querySelector("#setup");
const startLabel = setup.querySelector("button span");
const gameGrid = document.querySelector("#GameGrid");
const cards = [...gameGrid.querySelectorAll(".card")];
const normalRadio = document.querySelector("#optionNormal");
const coopRadio = document.querySelector("#optionCoop");
const turn = document.querySelector("#turn");
const clueGiver = document.querySelector("#clueGiver");
const endTurn = document.querySelector("#endTurn");
const scoreLeft = document.querySelector("#scoreLeft");
const scoreRight = document.querySelector("#scoreRight");
const leftCounter = scoreLeft.querySelector("span");
const rightCounter = scoreRight.querySelector("span");
const modal = document.querySelector("#modal");

const scanTitle = modal.querySelector("h2");
const backToStart = document.querySelector("#backToStart");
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
	turn.hidden = !coop || Boolean(state.result);
	if (!turn.hidden) {
		clueGiver.textContent = state.active === "left" ? "Links gibt Hinweise" : "Rechts gibt Hinweise";
	}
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
				solve();
				if (!board.hidden && !rules.open) {
					showResult();
				}
			}
		}, 500);
	} else if (state.result) {
		solve();
	} else {
		result.close();
	}
}

function showResult() {
	const black = state.revealed.indexOf("black");
	const outOfTime = state.result === "Ihr habt verloren!";
	result.classList.toggle("black-card", black !== -1);
	result.classList.toggle("out-of-time", outOfTime);
	resultTitle.textContent = state.result;
	resultReason.hidden = black === -1 && !outOfTime;
	if (black !== -1) {
		resultReason.textContent = `„${state.words[black]}“ war die schwarze Karte.`;
	} else if (outOfTime) {
		resultReason.textContent = "Ihr habt ohne Zeitmarker eine neutrale Karte aufgedeckt.";
	}
	[scoreLeft, scoreRight].forEach((score, i) => {
		resultScores[i].className = score.className;
		resultScores[i].textContent = score.textContent;
	});
	result.showModal();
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

function showScreen(screen) {
	if (screen !== board) {
		result.close();
	}
	start.hidden = screen !== start;
	board.hidden = screen !== board;
	modal.hidden = screen !== modal;
	actions.hidden = board.hidden;
	menu.hidden = waiting || (!state && screen === start);
	menuLabel.textContent = screen === start ? "Zurück" : "Menü";
	if (screen === start) {
		startLabel.textContent = state ? "Neue Runde starten" : "Spiel starten";
		coopRadio.checked = state?.mode === "cooperative";
		normalRadio.checked = !coopRadio.checked;
	}
	codes.replaceChildren();
}

function showConnection(message) {
	waiting = true;
	showScreen(modal);
	scanTitle.hidden = true;
	showBoard.hidden = true;
	backToStart.hidden = !history.state?.board;
	info.textContent = message;
}

function showPanel() {
	showScreen(modal);
	scanTitle.hidden = false;
	showBoard.hidden = false;
	backToStart.hidden = true;
	if (game) {
		info.textContent = "Live ist nicht erreichbar. Ihr spielt lokal und seht auf dem Handy nur Farben.";
	} else {
		info.textContent = state.mode === "cooperative"
			? "Scannt jeweils eure Seite und haltet die Codekarte geheim."
			: "Wer Hinweise gibt, scannt den QR-Code. Beide Teams nutzen dieselbe Karte.";
	}
	showInvites = true;
	for (const [side, value] of Object.entries(invites ?? game.maps)) {
		const box = document.createElement("div");
		box.className = "qrcode";
		if (side !== "both") {
			box.textContent = side === "left" ? "Links" : "Rechts";
		}
		const url = room
			? new URL(`./codekarte.html#${history.state.board.code}.${value}`, location.href).href
			: `https://tehes.github.io/codenames/codekarte.html?color=${
				value.map((color) => colorCodes[color]).join("")
			}&player=${state.starter}`;
		box.appendChild(createQRCode(url));
		codes.appendChild(box);
	}
}

function closePanel() {
	showInvites = false;
	showScreen(board);
}

/* --------------------------------------------------------------------------------------------------
Local games and connected rooms
---------------------------------------------------------------------------------------------------*/

function startLocal(mode) {
	room = null;
	waiting = false;
	game = deal(mode, wordList, state?.words);
	render(view(game, "board"));
	showPanel();
}

function startLive(mode, session) {
	showInvites = !session;

	room = connectRoom({
		session,
		mode,
		onStatus: showConnection,
		onState(message) {
			if (!invites) {
				history.replaceState({ board: message.session }, "");
				game = null;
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
			// Only a failed room creation may generate a local board.
			if (history.state?.board) {
				showConnection(message);
			} else {
				startLocal(mode);
			}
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
		if (navigator.onLine === false) {
			startLocal(action.mode);
		} else {
			startLive(action.mode);
		}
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

	help.addEventListener("click", () => {
		const coop = start.hidden && state ? state.mode === "cooperative" : coopRadio.checked;
		normalRules.hidden = coop;
		coopRules.hidden = !coop;
		rules.showModal();
		rules.scrollTop = 0;
	});
	menu.addEventListener("click", () => {
		if (start.hidden) {
			showScreen(start);
		} else if (showInvites) {
			showPanel();
		} else {
			closePanel();
		}
	});
	setup.addEventListener("submit", (event) => {
		event.preventDefault();
		act({ type: "deal", mode: coopRadio.checked ? "cooperative" : "competitive" });
	});
	resetButton.addEventListener("click", reset);
	nextRound.addEventListener("click", () => {
		result.close();
		reset();
	});
	endTurn.addEventListener("click", () => act({ type: "switch" }));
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
	codes.addEventListener("click", (event) => {
		if (event.target.closest(".qrcode")) {
			closePanel();
		}
	});
	showBoard.addEventListener("click", closePanel);
	showCodes.addEventListener("click", () => showPanel());
	backToStart.addEventListener("click", () => {
		room.disconnect();
		history.replaceState(null, "");
		room = null;
		invites = null;
		state = null;
		waiting = false;
		showInvites = false;
		showScreen(start);
	});

	if (history.state?.board) {
		startLive("competitive", history.state.board);
	} else {
		showScreen(start);
	}
}

globalThis.codenames = { init, solve };
globalThis.codenames.init();
