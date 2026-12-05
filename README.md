# Chess Coach

A chess program that teaches you while you play, from "what is a square" to blindfold chess.
Nothing to install and no account. It runs in your browser, on a computer or a phone.

## Start

**On this computer:** double-click **START.bat** (or `index.html`). No internet needed.

**On an iPhone:**

1. Open **https://sathwikpb.github.io/chess-coach/** in **Safari**.
2. Tap **Share** (the square with an arrow), then **Add to Home Screen**, then **Add**.
3. Open it from the knight icon. It fills the screen like an app, and after you have opened it once
   with internet it also works without.

On Android, open the address in Chrome and choose **Add to Home screen** from the menu.

## New to chess? Start with Learn

**Learn** is a course of 43 short lessons. Every step is done on the board: you tap squares, make
moves, collect stars and win little games against the computer. A wrong move is explained, often with
a red arrow showing what the other side would do about it.

| Chapter | What you pick up |
|---|---|
| 1. The board and the pieces | How each piece moves, the special moves, how to read moves like "Nc6" |
| 2. How a game is won | Check, checkmate, stalemate, the basic mates, making a new queen |
| 3. Keep your pieces | What pieces are worth, taking free ones, saving yours |
| 4. Your first moves | The four jobs, stopping the 4-move checkmate, well-known opening traps |
| 5. Tricks that win | Forks, pins, skewers, discovered attacks, back-row and smothered mates, sacrifices |
| 6. Play for real | A thinking habit, then games against stronger computer players |

Some lessons are **missions**: a real game with one goal (drop nothing, castle early, pull off two
tricks, or simply win). The coach keeps count and ticks the lesson when you manage it.

Moves are written in words ("knight to c6") with a picture of the piece. If you want the book
shorthand next to them, turn it on in **Guide**.

## What is where

| Section | What you do there |
|---|---|
| **Learn** | The course above. Start here. |
| **Play** | A game against the computer with the coach watching. |
| **Openings** | Standard openings and traps, move by move with the reason for each. Then practise them from memory. |
| **Training** | Tactics puzzles, your own past mistakes, the basic checkmates, and six blindfold drills. |
| **Visual lessons** | Openings for White and for Black. You are shown each move, make it, and see what they can play back. |
| **My path** | The steps from beginner to blindfold, today's practice list, and your most common weaknesses. |
| **Guide** | The five-step thinking routine, opening rules, tactics with pictures, endgames, notation. |

On a computer these are all in the bar at the top. On a phone, the last three are under **More**.

### While you play

- **Trick spotter** (on by default): when you have a checkmate, a free piece, a fork, a pin or another
  trick, the coach says so without saying what it is. Ask for a clue, then to be shown. After your move
  it tells you whether you found it.
- Every move you make gets a label: *Standard* (a known opening move), *Best*, *Excellent*, *Good*,
  *Inaccuracy*, *Mistake* or *Blunder*, with the reason in plain words.
- **Blunder guard** stops you before a bad move is answered, so you can find the problem and take it back.
- **Hint** reveals a little more each press. **Their threats** and **What can I do?** show what is
  possible in the position: checks, captures, candidate moves and plans.
- **Visual guide** (on by default, one button to switch off) draws blue arrows for standard opening
  moves and red arrows for what the computer is attacking, and lists the opening jobs still to do.
- Under **New game** you can choose your opponent's strength, an opening to practise, a danger-spotting
  drill, and plain discs or an empty board for blindfold play. The visual guide stays off on those.
- Tap a piece and then a square, or drag it. On a computer you can also type moves (`e4`, `Nf3`, `O-O`).

### Visual lessons

Choose **I play White** or **I play Black**, then an opening. Each can be studied three ways:

- **Learn:** you are shown your move and why, you make it, then numbered arrows show what they can play
  back, what each reply is after and where it leads. *Play this line through* lets you try a reply out,
  or move one of *their* pieces to ask "what if they do this?"
- **Watch:** plays the whole line (▶ Play, or Next for one move at a time; arrow keys and space work too).
- **Test me:** you make your moves from memory. A clean run marks the opening as learned and brings it
  back for review later.

An **Opening checklist** tracks the four first jobs (a pawn in the middle, both knights, both bishops,
a safe king) for both sides.

| If you are | Learn first |
|---|---|
| White | Italian Game (1.e4) or London System (1.d4) |
| Black, White played 1.e4 | Caro-Kann, or answer with 1…e5 |
| Black, White played 1.d4 | Queen's Gambit Declined |
| Black, White played 1.c4 or 1.Nf3 | …d5, …e6, …Nf6, …Be7, castle |

In these six the replies are written by hand and checked with the program's engine. In the other
openings the program works them out itself, which takes a few seconds: treat those as good advice,
not as gospel.

## A good daily session (20–30 minutes)

1. A few new lessons in **Learn** (until the course is done).
2. One blindfold drill.
3. Fix the mistakes saved from your own games.
4. One slow game, asking the five questions before every move.
5. Click the key moments afterwards and say why the better move was better.

The five questions: What did their move do? Which checks, captures and threats exist?
Which pieces are loose? What are my two or three candidate moves? What can they do after my move?

## The road to blindfold chess

Square colours → finding and naming squares → diagonals and knight jumps → following a game
by ear → playing with plain discs → playing on an empty board.

## The web copy

The app is online at **https://sathwikpb.github.io/chess-coach/**, served by GitHub Pages from the
`main` branch of this repository.

To update it after changing a file:

```
git add -A
git commit -m "Say what changed"
git push
```

It takes a minute or two. Phones pick the new version up the next time they open it with internet.

The app is plain files, so any other web host works too.

## Good to know

- Progress is saved in the browser you use, on that device only. The iPhone home screen icon keeps its
  own progress, separate from Safari and from your computer. Clearing site data erases it.
- The coach is a small engine written for this program. It is dependable for spotting loose pieces
  and short tactics, but it is far weaker than a dedicated engine such as Stockfish, and its opinion
  about quiet positions is only approximate.
- The "speak moves" options use your device's built-in voice.

## For developers

No build step. With Node.js installed:

```
node tests/perft.js
node tests/test.js
```

If you add a file that the page loads, add it to the list in `sw.js` too (the tests check this).

Piece drawings by Colin M.L. Burnett, used under the BSD licence option.
