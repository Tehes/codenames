# Codenames Web

[Play Codenames in your browser](https://tehes.github.io/codenames/)

Play in German around one shared screen. Split into two teams or work together
to find 15 agents. Everyone sees the same 5 × 5 grid of words.
The players giving clues scan a QR code to see a secret color map on their phones.

Imagine **Krone**, **Kiefer** and **Stamm** are all yours. The clue *Wald – 3*
might lead your team to all three. But what if **Blatt** belongs to the other team?

## How to play

Give your clue out loud using one word and the number of cards it connects.
The guessers discuss the clue and tap a word on the shared board to reveal its
color. The board keeps score and the phones show who starts.

### Local or live

Choose **Lokal** for a simple color map that works offline once cached.
Scan again after each new deal. Reloading the board starts a fresh round.

Choose **Live** before scanning to see the words on each phone in their
secret colors. Revealed words are crossed out automatically. In Coop, a
neutral guess crosses out the word for one side and leaves it marked for
the other. Only the shared board can reveal words.

Tap **Codenames** to deal again. Connected phones follow along without
another scan. Reloading the same tab restores a live game. Use **Live · QR-Codes**
to reconnect a phone or return to local play. Changing between Normal and
Coop starts a new round and requires a fresh scan.

### Normal · Two teams

Both spymasters scan the same QR code. Once they have the code card on their
phones, tap the QR code on the shared screen to reveal the words.

The starting team has nine agents to find and the other team has eight.
Find all your agents first to win. A wrong guess can uncover an opponent’s
agent, and revealing the black assassin ends the game.

### Coop · One shared goal

Each side scans its own QR code and keeps its map hidden from the other side.
Both maps show nine green agents. Exactly three positions overlap, so together
you need to find **15 different agents**. A word that is safe on one map can
be the assassin on the other.

Use **Links** (left) and **Rechts** (right) to select the map of the player
giving the clue. You start with nine time tokens. Switching sides costs a token,
and a neutral guess switches sides automatically. Once you run out of tokens,
another neutral guess ends the game.

## How it works

The [game](js/game.js) draws 25 cards from a [list of 300 German words](data/words.json).
When you start another round on the same page, the previous 25 words sit out
for one round.

To keep agents from bunching up, the game places cards in random positions.
A breadth-first search checks all eight directions, including diagonals,
before accepting a placement. No connected group of one color exceeds four
cards.

The built-in [QR code generator](js/qr.js) renders an SVG directly in the
browser. In local play the link encodes one digit per square and the starting
side. The [code card](js/spymaster.js) reconstructs the map from the link.

In Live, the QR code carries a private invitation. A [Cloudflare Worker](api/main.js)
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
