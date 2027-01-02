# Codenames Web

| Home | Shared board | Secret code card |
| :---: | :---: | :---: |
| ![Choose a mode] | ![The 25 words everyone sees] | ![The same words in their hidden colors] |

[Choose a mode]: img/home.png
[The 25 words everyone sees]: img/board.png
[The same words in their hidden colors]: img/key.png

Look at the blue words on the code card. How would you get your team to pick
**Kiefer** (pine), **Krone** (crown) and **Stamm** (trunk) with a single clue?
**Blatt** (leaf) is yellow. If your team picks it, your turn ends.

[Play Codenames in your browser](https://tehes.github.io/codenames/) with two competing
teams or as one group. The interface and all 300 words are in German.

## How to play

Gather around one shared screen with two phones. Choose **Normal** or **Coop**
and tap **Spiel starten**. Each clue giver scans a QR code to see a secret color
map on their phone. Tap **Spielbrett anzeigen** on the shared screen. Everyone
sees the same 25 words, but the colors stay hidden until someone guesses.

1. **Give a clue.** Pick one or more words of your color. Say a single word that
   links them, followed by the number of words you mean.
2. **Make a guess.** Discuss the clue and tap one word at a time on the shared
   board. Make at least one guess. The clue giver stays silent.
3. **Check the color.** Any word of your color is a hit. You can stop or guess
   again. Yellow ends your turn. If you pick black, you lose immediately.

### Example

To connect **Kiefer**, **Krone** and **Stamm**, you say **“Wald, drei”**
(forest, three).
Your teammates tap **Kiefer**. It turns blue, so they try **Blatt** next.
It fits the clue, but it turns yellow. Your turn ends with **Krone** and **Stamm**
still to find.

### What counts as a clue?

Your clue must relate to the meaning of the words. You can’t use *K* to point to
**Kiefer** and **Krone** just because they start with the same letter, or *oben*
(top) to point to the first row. Visible words, their parts and variations are off
limits. While **Bergsteiger** (mountaineer) is on the board, you can’t say *Berg* (mountain).

## Game modes

Tap **Spielregeln** for the full German rules. The section for your mode opens
automatically. **Neue Runde** deals fresh words. **Menü** ends the game for everyone.

### Normal · Two teams

Red and Blue take turns. The two clue givers, one per team, scan the same QR code.
The phones show which team starts. That team needs nine words, the other eight.
If you reveal an opponent’s word, it counts for them and your turn ends. The
first team to uncover all its words wins.

You get **one extra guess** beyond the number in the clue. Suppose Blue’s
next clue is *Fahrplan, zwei* (timetable, two). After finding **Zug** (train)
and **Uhr** (clock), Blue can use its third guess to revisit *Wald* and try **Krone**.

### Coop · One shared goal

Play as a pair or split into two groups. Each side scans its own QR code, **Links**
(left) or **Rechts** (right). Each card has nine green words. Three appear in
green on both cards, so together you need to find **15 different words**.

Take turns giving clues. Only the clue giver’s colors count. A word can be black
on your own card and still be the right guess on your partner’s. Keep guessing
as long as you find green words, or tap **Zug beenden** to stop.

You have nine time tokens. Each turn costs one. When they run out, keep guessing
using only earlier clues. One wrong guess now ends the game.

## Behind the game

### What makes a good word?

The same word can suggest very different clues depending on what else is on the board.

| Clue | Words it connects | Meaning of *Krone* |
| --- | --- | --- |
| Wald (forest) | Kiefer, Krone, Stamm | The crown of a tree |
| Monarchie (monarchy) | König, Königin, Krone | A royal crown |
| Zahnarzt (dentist) | Mund, Kiefer, Krone | A dental crown |

**Kiefer** changes meaning too. In the forest it’s a pine tree. At the dentist’s
it’s a jaw. That kind of ambiguity is one of the [selection criteria](GUIDELINES.md)
for the [German word list](data/words.json).

### How are the colors distributed?

The [game](js/game.js) deals 25 words at random, excluding the previous round’s
words. To keep colors from clustering, it checks each placement with a
breadth-first search. It skips any square that would connect more than four
cards of the same color, even diagonally.

### Who sees which colors?

In a live game, each room runs in a Cloudflare Durable Object. The
[Worker](api/main.js) sends each device its own view over WebSockets.
During play the board gets the words and the results of guesses. Each phone
also gets the colors for its role.

In Coop, the first yellow guess on a word leaves a yellow border on the board.
The clue giver’s phone crosses out the word. The other phone keeps it in play
because it might be green on that side.

Connected phones follow each new round automatically. Reloading the same tab
restores a live game. The [live room guide](api/README.md) explains how devices reconnect.

### How does the game work without a server?

If the board can’t connect when a game starts, the browser runs the same game
logic as the Worker. The [QR code generator](js/qr.js) encodes the starting side
and one digit per square in the link. The [code card](js/spymaster.js) on each phone
turns those digits back into a grid of colors. Match the squares by position and scan again
after each deal.

## Installation and offline play

You can play directly in the browser or add the game to your home screen.

Before playing offline, open the board and scan a code on each phone while online.
Let each page load fully, then reload it once. The [service worker](service-worker.js)
saves the files on each device. Use the same browser on each phone when scanning
future codes.

## Credits

- [Codenames](https://www.czechgames.com/games/codenames-2015) by Vlaada Chvátil
  and [Codenames Duet](https://www.czechgames.com/games/codenames-duet-2017) by
  Vlaada Chvátil and Scot Eaton, published by Czech Games Edition.
- Web version by [Tino Sabetta](https://github.com/Tehes).
- [Oswald](https://fonts.google.com/specimen/Oswald) via Google Fonts.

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
