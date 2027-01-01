/* --------------------------------------------------------------------------------------------------
Imports
---------------------------------------------------------------------------------------------------*/

import { AUTO_RELOAD_ON_SW_UPDATE, USE_SERVICE_WORKER } from "./service-worker-config.js";
import { initServiceWorker } from "./service-worker-manager.js";

/* --------------------------------------------------------------------------------------------------
Variables
---------------------------------------------------------------------------------------------------*/

const colors = ["blue", "red", "neutral", "black", "green"];
const starterNames = {
    left: "Links",
    right: "Rechts",
    blue: "Team Blau",
    red: "Team Rot",
};

/* --------------------------------------------------------------------------------------------------
DOM references
---------------------------------------------------------------------------------------------------*/

const cards = document.querySelectorAll(".card");
const starter = document.querySelector("h1 span");

/* --------------------------------------------------------------------------------------------------
UI rendering
---------------------------------------------------------------------------------------------------*/

function makeBoard(colorParam) {
    cards.forEach((card, i) => {
        card.classList.add(colors[colorParam[i]]);
    });
}

/* --------------------------------------------------------------------------------------------------
Initialization
---------------------------------------------------------------------------------------------------*/

function init() {
    initServiceWorker({
        useServiceWorker: USE_SERVICE_WORKER,
        autoReloadOnSwUpdate: AUTO_RELOAD_ON_SW_UPDATE,
    });

    const urlParams = new URLSearchParams(globalThis.location.search);
    makeBoard(urlParams.get("color"));
    starter.textContent = starterNames[urlParams.get("player")];
}

/* --------------------------------------------------------------------------------------------------
Public members
---------------------------------------------------------------------------------------------------*/

globalThis.spymaster = {
    init,
};

globalThis.spymaster.init();
