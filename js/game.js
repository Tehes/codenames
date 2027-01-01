// Neighbors include diagonals and never change between shuffles.
const neighbors = Array.from({ length: 25 }, (_, i) => {
	const adjacent = [];
	for (let j = 0; j < 25; j++) {
		if (i !== j && Math.abs(i % 5 - j % 5) <= 1 && Math.abs(Math.floor(i / 5) - Math.floor(j / 5)) <= 1) {
			adjacent.push(j);
		}
	}
	return adjacent;
});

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

function fits(colors, index, color) {
	const queue = [index];
	for (const current of queue) {
		for (const n of neighbors[current]) {
			if (colors[n] === color && !queue.includes(n)) {
				queue.push(n);
				if (queue.length > 4) {
					return false;
				}
			}
		}
	}
	return true;
}

function makeMap(groups) {
	const positions = Array.from({ length: 25 }, (_, i) => i);
	// Place the largest groups first. Retry if the remaining spaces cannot fit a group.
	while (true) {
		const colors = Array(25).fill(null);
		const complete = groups.every(([color, count]) => {
			for (const i of shuffle(positions)) {
				if (!colors[i] && fits(colors, i, color)) {
					colors[i] = color;
					count--;
					if (count === 0) {
						return true;
					}
				}
			}
			return false;
		});
		if (complete) {
			return colors.map((color) => color ?? "black");
		}
	}
}

export function deal(mode, wordList, previous = []) {
	const words = shuffle(wordList.filter((word) => !previous.includes(word))).slice(0, 25);
	const game = { mode, words, revealed: Array(25).fill(null), result: "" };
	if (mode === "competitive") {
		const [starter, other] = shuffle(["blue", "red"]);
		game.starter = starter;
		game.maps = { both: makeMap([[starter, 9], [other, 8], ["neutral", 7]]) };
	} else {
		game.starter = shuffle(["left", "right"])[0];
		game.active = game.starter;
		game.tokens = 9;
		game.misses = Array(25).fill(null);
		const groups = [["neutral", 13], ["green", 9]];
		const left = makeMap(groups);
		let right;
		// Three shared green cards leave 15 distinct targets across both boards.
		do {
			right = makeMap(groups);
		} while (left.filter((color, i) => color === "green" && right[i] === "green").length !== 3);
		game.maps = { left, right };
	}
	return game;
}

function switchSide(game) {
	const next = game.active === "left" ? "right" : "left";
	if (game.maps[next].some((color, i) => color === "green" && game.revealed[i] !== "green")) {
		game.active = next;
	}
	if (game.tokens > 0) {
		game.tokens--;
	}
}

export function play(game, action) {
	if (game.result) {
		return false;
	}
	if (action.type === "switch" && game.mode === "cooperative") {
		switchSide(game);
		return true;
	}
	const { index } = action;
	if (action.type !== "reveal" || !Number.isInteger(index) || index < 0 || index >= game.words.length) {
		return false;
	}
	const previous = game.revealed[index];
	if (previous && (previous !== "neutral-border" || game.misses[index] === game.active)) {
		return false;
	}
	const color = game.maps[game.active ?? "both"][index];
	game.revealed[index] = color;
	if (color === "black") {
		game.result = "Spiel beendet";
	} else if (game.mode === "competitive") {
		if (!game.maps.both.some((team, i) => team === color && !game.revealed[i]) && color !== "neutral") {
			game.result = color === "blue" ? "Blau gewinnt" : "Rot gewinnt";
		}
	} else if (color === "neutral") {
		// A neutral guess only rules the card out for the side giving this clue.
		if (!previous) {
			game.misses[index] = game.active;
			game.revealed[index] = "neutral-border";
		}
		if (game.tokens === 0) {
			game.result = "Ihr habt verloren!";
		}
		switchSide(game);
	} else if (game.revealed.filter((card) => card === "green").length === 15) {
		game.result = "Ihr habt gewonnen!";
	}
	return true;
}

export function view(game, role) {
	const { mode, words, starter, active, tokens, revealed, misses, result } = game;
	const state = { mode, words, starter, active, tokens, revealed, misses, result };
	if (role !== "board") {
		state.colors = game.maps[role];
	} else if (result && mode === "competitive") {
		state.colors = game.maps.both;
	}
	return state;
}
