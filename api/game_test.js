import words from "../data/words.json" with { type: "json" };
import { deal, play, view } from "../js/game.js";

function assert(condition, message) {
	if (!condition) {
		throw new Error(message);
	}
}

function reveal(game, index) {
	return play(game, { type: "reveal", index });
}

Deno.test("Normal hides the key until the last agent is revealed", () => {
	for (const team of ["red", "blue"]) {
		const game = deal("competitive", words);
		const colors = game.maps.both;
		assert(!view(game, "board").colors, "Visible key");
		assert(colors.filter((c) => c === game.starter).length === 9, "Starting team");
		assert(!reveal(game, -1) && !reveal(game, 25) && !reveal(game, "0"), "Invalid reveal");
		colors.forEach((color, i) => {
			if (color === team) {
				assert(reveal(game, i) && !reveal(game, i), "Repeated reveal");
			}
		});
		assert(game.result === (team === "red" ? "Rot gewinnt" : "Blau gewinnt"), "Wrong winner");
		assert(view(game, "board").colors === colors, "Missing solution");
		assert(!reveal(game, colors.indexOf("black")), "Changed finished round");
	}
});

Deno.test("Coop counts shared targets once and wins with 15 distinct agents", () => {
	const game = deal("cooperative", words);
	const first = game.active;
	for (let side = 0; side < 2; side++) {
		game.maps[game.active].forEach((color, i) => {
			if (color === "green") {
				reveal(game, i);
			}
		});
		if (side === 0) {
			assert(!game.result, "Early win");
			play(game, { type: "switch" });
			assert(game.active !== first && game.tokens === 8, "Switch");
			play(game, { type: "switch" });
			assert(game.active !== first && game.tokens === 7, "Ending a turn must skip the completed side");
			const index = game.maps[game.active].findIndex((color, i) => color === "neutral" && !game.revealed[i]);
			reveal(game, index);
			assert(game.active !== first && game.tokens === 6, "A neutral guess must also skip the completed side");
		}
	}
	assert(game.revealed.filter((c) => c === "green").length === 15 && game.result === "Ihr habt gewonnen!", "Win");
});

Deno.test("Coop neutral guesses are side-specific and spend one token", () => {
	for (const color of ["neutral", "green", "black"]) {
		const game = deal("cooperative", words);
		game.active = "left";
		game.maps.left[0] = "neutral";
		game.maps.right[0] = color;
		reveal(game, 0);
		assert(game.active === "right" && game.misses[0] === "left" && game.tokens === 8, "Neutral");
		play(game, { type: "switch" });
		assert(!reveal(game, 0) && game.tokens === 7, "Repeated guess on same side");
		play(game, { type: "switch" });
		assert(reveal(game, 0) && game.revealed[0] === color, "Other side");
		assert(!reveal(game, 0), "Reopened resolved card");
		assert((game.result === "Spiel beendet") === (color === "black"), "Assassin");
	}
});

Deno.test("Coop loses on a neutral guess after the last token", () => {
	const game = deal("cooperative", words);
	for (let i = 0; i < 9; i++) {
		play(game, { type: "switch" });
	}
	assert(!game.result && game.tokens === 0, "Early loss");
	reveal(game, game.maps[game.active].indexOf("neutral"));
	assert(game.result === "Ihr habt verloren!", "Expected loss");
});

function checkMap(colors, counts) {
	for (const [color, count] of Object.entries(counts)) {
		assert(colors.filter((c) => c === color).length === count, `Invalid count for ${color}`);
	}
	const visited = new Set();
	function size(index, color) {
		if (visited.has(index) || colors[index] !== color) {
			return 0;
		}
		visited.add(index);
		let total = 1;
		for (let row = -1; row <= 1; row++) {
			for (let column = -1; column <= 1; column++) {
				const x = index % 5 + column;
				if (x >= 0 && x < 5) {
					total += size(index + row * 5 + column, color);
				}
			}
		}
		return total;
	}
	colors.forEach((color, i) => assert(size(i, color) <= 4, "Oversized cluster"));
}

Deno.test("Generated rounds respect card counts, overlaps, cluster size and excluded words", () => {
	for (let i = 0; i < 500; i++) {
		const normal = deal("competitive", words);
		checkMap(normal.maps.both, { red: 8, blue: 8, [normal.starter]: 9, neutral: 7, black: 1 });
		const coop = deal("cooperative", words, normal.words);
		assert(new Set([...normal.words, ...coop.words]).size === 50, "Duplicate word");
		const { left, right } = coop.maps;
		checkMap(left, { green: 9, neutral: 13, black: 3 });
		checkMap(right, { green: 9, neutral: 13, black: 3 });
		assert(left.filter((c, i) => c === "green" && right[i] === c).length === 3, "Wrong overlap");
	}
});
