/* --------------------------------------------------------------------------------------------------
Imports
---------------------------------------------------------------------------------------------------*/

import { AUTO_RELOAD_ON_SW_UPDATE, USE_SERVICE_WORKER } from "./service-worker-config.js";
import { initServiceWorker } from "./service-worker-manager.js";
import { createQRCode } from "./qr.js";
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

const words = [...wordList];
const GREEN_TARGET = 15;

let mode = "competitive";
let blueCount;
let redCount;
let greenCounterLeft;
let greenCounterRight;
let solved;
let timeTokens;
let activePlayer;
let suddenDeath;

/* --------------------------------------------------------------------------------------------------
DOM references
---------------------------------------------------------------------------------------------------*/

const logo = document.querySelector("h1");
const gameGrid = document.querySelector("#GameGrid");
const cards = document.querySelectorAll(".card");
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

/* --------------------------------------------------------------------------------------------------
Helper functions
---------------------------------------------------------------------------------------------------*/

function shuffle(array) {
    let currentIndex = array.length;
    while (currentIndex !== 0) {
        const randomIndex = Math.floor(Math.random() * currentIndex);
        currentIndex--;
        [array[currentIndex], array[randomIndex]] = [
            array[randomIndex],
            array[currentIndex],
        ];
    }
    return array;
}

function generateHash(colorArray) {
    return colorArray.map((color) => colorCodes[color]).join("");
}

/* --------------------------------------------------------------------------------------------------
Game logic
---------------------------------------------------------------------------------------------------*/

function startGame(playedWords = []) {
    shuffle(words);
    // Keep the previous round's words out of the next deal.
    words.push(...playedWords);

    if (mode === "competitive") {
        const startingTeam = shuffle(["blue", "red"])[0];
        blueCount = (startingTeam === "blue") ? 9 : 8;
        redCount = (startingTeam === "red") ? 9 : 8;

        playerSwitch.classList.add("hidden");

        scoreLeft.firstChild.textContent = "Team Blau: ";
        leftCounter.textContent = "0";
        scoreLeft.classList.replace("green", "blue");

        scoreRight.firstChild.textContent = "Team Rot: ";
        rightCounter.textContent = "0";
        scoreRight.classList.replace("green", "red");

        const colors = setColorsWithNoBigClusters(startingTeam);
        makeQRCode(generateHash(colors), startingTeam);
        setCards({ colors });
    } else if (mode === "cooperative") {
        activePlayer = shuffle(["left", "right"])[0];
        timeTokens = 9;
        greenCounterLeft = 0;
        greenCounterRight = 0;

        playerSwitch.classList.remove("hidden");
        if (activePlayer === "left") {
            leftRadio.checked = true;
        } else {
            rightRadio.checked = true;
        }

        scoreLeft.firstChild.textContent = "Punkte: ";
        leftCounter.textContent = "0";
        scoreLeft.classList.replace("blue", "green");

        scoreRight.firstChild.textContent = "Zeitmarker: ";
        rightCounter.textContent = timeTokens;
        scoreRight.classList.replace("red", "green");

        const colorsLeft = setColorsWithNoBigClusters();
        let colorsRight;
        let matchCount;
        // Three shared green cards leave 15 distinct targets across both boards.
        do {
            colorsRight = setColorsWithNoBigClusters();
            matchCount = 0;
            for (let i = 0; i < colorsLeft.length; i++) {
                if (colorsLeft[i] === "green" && colorsRight[i] === "green") {
                    matchCount++;
                }
            }
        } while (matchCount !== 3);

        makeQRCode(generateHash(colorsLeft), activePlayer);
        makeQRCode(generateHash(colorsRight), activePlayer);
        setCards({ colorsLeft, colorsRight });
    }

    solved = false;
    suddenDeath = false;
    gameGrid.addEventListener("transitionend", isFinished);
}

function reset() {
    gameGrid.removeEventListener("transitionend", isFinished);

    cards.forEach((card) => {
        card.classList.remove(
            "blue",
            "red",
            "black",
            "neutral",
            "green",
            "neutral-border",
        );
    });

    startGame(words.splice(0, 25));
}

function setColorsWithNoBigClusters(startingTeam) {
    let colors;
    if (mode === "competitive") {
        colors = [
            ...Array(8).fill("blue"),
            ...Array(8).fill("red"),
            ...Array(7).fill("neutral"),
            "black",
            startingTeam,
        ];
    } else if (mode === "cooperative") {
        colors = [
            ...Array(9).fill("green"),
            ...Array(13).fill("neutral"),
            ...Array(3).fill("black"),
        ];
    }

    do {
        shuffle(colors);
    } while (hasTooLargeCluster(colors, 4));
    return colors;
}

// Clusters include diagonally adjacent cards.
function hasTooLargeCluster(colors, maxClusterSize) {
    const rows = 5;
    const cols = 5;
    const visited = new Array(colors.length).fill(false);

    function getNeighbors(r, c) {
        const neighbors = [];
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) {
                    continue;
                }
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
                    neighbors.push(nr * cols + nc);
                }
            }
        }
        return neighbors;
    }

    function bfs(startIndex) {
        const queue = [startIndex];
        visited[startIndex] = true;
        const startColor = colors[startIndex];
        let clusterSize = 0;

        while (queue.length > 0) {
            const current = queue.shift();
            clusterSize++;
            if (clusterSize > maxClusterSize) {
                return clusterSize;
            }
            const r = Math.floor(current / cols);
            const c = current % cols;

            const neighbors = getNeighbors(r, c);
            for (const n of neighbors) {
                if (!visited[n] && colors[n] === startColor) {
                    visited[n] = true;
                    queue.push(n);
                }
            }
        }
        return clusterSize;
    }

    for (let i = 0; i < colors.length; i++) {
        if (!visited[i]) {
            const size = bfs(i);
            if (size > maxClusterSize) {
                return true;
            }
        }
    }
    return false;
}

function play(ev) {
    const card = ev.target;
    if (!card.classList.contains("card")) {
        return;
    }
    if (solved === true) {
        reset();
        return;
    }

    if (mode === "competitive") {
        if (card.dataset.color) {
            card.classList.add(card.dataset.color);
            card.textContent = "";
        }
    } else if (mode === "cooperative") {
        const key = activePlayer === "left" ? "coopLeft" : "coopRight";
        const activeColor = card.dataset[key];
        delete card.dataset[key];

        if (!activeColor) {
            return;
        } else if (activeColor === "neutral") {
            if (card.classList.contains("neutral-border")) {
                card.classList.add(activeColor);
                card.textContent = "";
            } else {
                card.classList.add("neutral-border");
            }
            if (timeTokens === 0) {
                suddenDeath = true;
            }
            togglePlayerSwitchUI();
        } else {
            card.classList.add(activeColor);
            card.textContent = "";
            if (activeColor === "green") {
                if (activePlayer === "left") {
                    greenCounterLeft++;
                } else if (activePlayer === "right") {
                    greenCounterRight++;
                }
            }
        }
    }

    if (mode === "competitive") {
        leftCounter.textContent = gameGrid.querySelectorAll(".blue").length;
        rightCounter.textContent = gameGrid.querySelectorAll(".red").length;
    } else if (mode === "cooperative") {
        leftCounter.textContent = gameGrid.querySelectorAll(".green").length;
    }
}

function isFinished() {
    let message;

    if (gameGrid.querySelectorAll(".black").length === 1) {
        message = "Spiel beendet";
    } else if (blueCount === gameGrid.querySelectorAll(".blue").length) {
        message = "Blau gewinnt";
    } else if (redCount === gameGrid.querySelectorAll(".red").length) {
        message = "Rot gewinnt";
    } else if (GREEN_TARGET === gameGrid.querySelectorAll(".green").length) {
        message = "Ihr habt gewonnen!";
    } else if (suddenDeath) {
        message = "Ihr habt verloren!";
    } else {
        return;
    }

    alert(message);
    solve();
}

function solve() {
    gameGrid.removeEventListener("transitionend", isFinished);

    cards.forEach((card) => {
        if (mode === "competitive") {
            card.classList.add(card.dataset.color);
        }
        card.textContent = card.dataset.word;
    });
    solved = true;
}

/* --------------------------------------------------------------------------------------------------
UI rendering
---------------------------------------------------------------------------------------------------*/

function setCards({ colors, colorsLeft, colorsRight }) {
    cards.forEach((card, i) => {
        if (mode === "competitive") {
            card.dataset.color = colors[i];
        } else if (mode === "cooperative") {
            card.dataset.coopLeft = colorsLeft[i];
            card.dataset.coopRight = colorsRight[i];
        }
        card.dataset.word = words[i];
        card.textContent = words[i];
    });
}

function makeQRCode(colors, activePlayer) {
    const url = `https://tehes.github.io/codenames/spymaster.html?color=${colors}&player=${activePlayer}`;
    const qrContainer = document.createElement("div");
    qrContainer.classList.add("qrcode");
    qrContainer.appendChild(createQRCode(url));
    modal.appendChild(qrContainer);
    modal.classList.remove("invisible");
}

function togglePlayerSwitchUI() {
    if (leftRadio.checked && greenCounterRight < 9) {
        rightRadio.checked = true;
    } else if (rightRadio.checked && greenCounterLeft < 9) {
        leftRadio.checked = true;
    }
    playerToggleHandler();
}

/* --------------------------------------------------------------------------------------------------
Event handling
---------------------------------------------------------------------------------------------------*/

function deleteQR() {
    modal.classList.add("invisible");
    modal.replaceChildren();
}

function modeSwitchHandler() {
    if (normalRadio.checked) {
        mode = "competitive";
    } else if (coopRadio.checked) {
        mode = "cooperative";
    }
    reset();
}

function playerToggleHandler() {
    activePlayer = leftRadio.checked ? "left" : "right";
    if (timeTokens > 0) {
        timeTokens--;
        rightCounter.textContent = timeTokens;
    }

    // Switch back if the selected player has already found all nine green cards.
    setTimeout(() => {
        if (activePlayer === "left" && greenCounterLeft === 9) {
            rightRadio.checked = true;
        } else if (activePlayer === "right" && greenCounterRight === 9) {
            leftRadio.checked = true;
        }
    }, 500);
}

/* --------------------------------------------------------------------------------------------------
Initialization
---------------------------------------------------------------------------------------------------*/

function init() {
    initServiceWorker({
        useServiceWorker: USE_SERVICE_WORKER,
        autoReloadOnSwUpdate: AUTO_RELOAD_ON_SW_UPDATE,
    });

    logo.addEventListener("click", reset);
    modeSwitch.addEventListener("change", modeSwitchHandler);
    playerSwitch.addEventListener("change", playerToggleHandler);
    gameGrid.addEventListener("click", play);
    modal.addEventListener("click", deleteQR);

    startGame();
}

/* --------------------------------------------------------------------------------------------------
Public members
---------------------------------------------------------------------------------------------------*/

globalThis.codenames = {
    init,
    solve,
};

globalThis.codenames.init();
