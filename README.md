# Codenames Web

[Play Codenames in your browser](https://tehes.github.io/codenames/)

Play in German around one shared screen. Split into two teams or work together
to find 15 green words. Everyone sees the same 5 × 5 grid of words.
The players giving clues scan a QR code to see a secret color map on their phones.

Imagine **Krone**, **Kiefer** and **Stamm** are all yours. The clue *Wald – 3*
might lead your team to all three. But what if **Blatt** belongs to the other team?

## How to play

Give your clue out loud using one word and the number of cards it connects.
The guessers discuss the clue and tap a word on the shared board to reveal its
color. The board keeps score and the phones show who starts.

### Starting a game

Choose **Normal** or **Coop** and tap **Spiel starten**. The board connects
automatically. Scan the QR code to see the words on each phone in their
secret colors. Revealed words are crossed out automatically. In Coop, a
neutral guess crosses out the word for one side and leaves it marked for
the other. Only the shared board can reveal words.

Tap **Neue Runde** to deal again. Connected phones follow along without
another scan. Reloading the same tab restores a live game. Tap **QR-Codes**
to reconnect a phone. **Menü** ends the game for everyone and returns the
board to the start screen. Reloading there keeps you on the start screen.
Starting a new game requires a fresh scan.

If the board cannot connect at the start, it deals locally. Each phone shows
only the colors. Scan again after each local deal. If a live game loses its
connection, it reconnects to the same room and keeps your progress.

Both the shared board and the phones follow the device’s light or dark color
scheme automatically.

### Normal · Two teams

The clue givers on both teams scan the same QR code. Once they have the code card on their
phones, tap the QR code on the shared screen to reveal the words.

The starting team has nine words to find and the other team has eight.
Find all your words first to win. A wrong guess can uncover an opponent’s
word, and revealing the black card ends the game.

### Coop · One shared goal

Each side scans its own QR code and keeps its map hidden from the other side.
Both maps show nine green words. Exactly three positions overlap, so together
you need to find **15 different words**. A word that is safe on one map can
be black on the other.

The board shows who gives clues. Tap **Zug beenden** on the board to end
your turn. In live games, the guessing side can also end the turn from
their phone. A neutral guess ends it automatically. Each turn uses one of your nine time
tokens, even if the other side has finished and you keep giving clues.
Once you run out of tokens, another neutral guess ends the game.

## How it works

The [game](js/game.js) draws 25 cards from a [list of 300 German words](data/words.json).
When you start another round in the same room or play consecutive local
rounds, the previous 25 words sit out for one round.

To keep colors from bunching up, the game places cards in random positions.
A breadth-first search checks all eight directions, including diagonals,
before accepting a placement. No connected group of one color exceeds four
cards.

The built-in [QR code generator](js/qr.js) renders an SVG directly in the
browser. In local play the link encodes one digit per square and the starting
side. The [code card](js/spymaster.js) reconstructs the map from the link.

In a live game, the QR code carries a private invitation. A [Cloudflare Worker](api/main.js)
runs the same game logic in a Durable Object for each room. It sends a separate
view to each device over WebSockets. The board receives the public moves and
each phone receives its own key. Rooms expire after six hours without a move.

## Home screen and offline play

You can play without installing anything. If your browser offers **Install**
or **Add to Home Screen**, you can also launch the board from there.

Before playing offline, open the board on the shared device and scan a code
on each phone while online. On the first visit, let each page load fully,
then reload it once while still connected. The [service worker](service-worker.js)
caches pages as you visit them, so each device needs its own copy.

Once cached, the same code card page can display new maps offline. Open the
links in the same browser you used to prepare each phone. If the browser clears
its cache, you’ll need to go online again.

## License and usage

The [Project Source-Available License v1.0](LICENSE.txt) applies only to the
original code and other materials Tino Sabetta created for Codenames Web.
It grants no rights to the Codenames board game, its name, trademarks, artwork,
rules or other game materials. Third-party materials retain their own terms.

You may view, download and modify the covered materials for personal,
educational and non-commercial purposes. Commercial use, paid hosting and
resale require prior written permission from the copyright holder.

If you publicly redistribute Codenames Web or a modified version, you must

- prominently credit Codenames Web and link to the [original repository](https://github.com/Tehes/codenames)
- visibly credit Codenames Web and Tino Sabetta with that link wherever technically and contextually appropriate
- clearly identify any modified version as modified and unofficial

You may not present your version as the original project or imply that
Tino Sabetta endorses it.

## Disclaimer

This project is developed solely for non-commercial and personal entertainment
purposes. It is an independent, unofficial web implementation of the
**Codenames** board game. **This project is not affiliated with, endorsed by, or
sponsored by the official Codenames game publisher or manufacturer.** All
intellectual property rights to the original board game and its components
remain with their respective owners. No money is charged for playing, and no
advertisements are included. Use at your own risk.
