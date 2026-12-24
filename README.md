[README.md](https://github.com/user-attachments/files/36536967/README.md)
# ♞ Chess Coach

**Live website:** [Chess Coach](https://arunan06.github.io/chess-coach/)

A modern, mobile-friendly chess app that runs entirely in your browser. It works offline, with no install, no backend and no external services.

## Features

### Game modes
- **Player vs Computer** with 5 difficulty levels
- **Player vs Player** on one device, with no analysis or hints

### Chess rules
- All official rules: castling, en passant, promotion, check, checkmate and stalemate
- Draws by threefold repetition, fifty-move rule and insufficient material
- Legal-move highlights, last-move highlight, and the king glows red when in check
- Tap-to-move or drag-and-drop, smooth piece animation, board flipping and captured pieces

### Play tools
- Chess clock (1, 3, 5 or 10 minutes, or no clock)
- Undo, redo, resign and draw offer
- Custom player names
- Sound effects for move, capture, castling, check and checkmate
- Result screen with the winner, how the game ended, duration and move count

### Learning
- **Coach** (vs Computer): plain-English explanation of every move and a graded verdict on yours
- **Hint** button that shows the best move on the board
- **My Game**: replay your finished game move by move, with explanations and better-move suggestions
- **Lessons**: board setup, opening, middlegame, endgame and five checkmate patterns
- Opening names, and a PGN analyzer for games from chess.com or lichess

### Saving and settings
- Auto-save after every move, with **Resume saved game**
- Game history (last 30 games) with replay
- Win, loss and draw statistics
- Copy PGN or FEN, and import a FEN or PGN
- Light and dark theme, four board colour themes, and remembered preferences

## AI levels

| Level | Name | How it plays |
|---|---|---|
| 1 | Beginner | Lowest search time and the most move variety |
| 2 | Intermediate | Short Stockfish search with controlled move variety |
| 3 | Advanced | Deeper search with less move variety |
| 4 | Expert | Deeper, more selective Stockfish search |
| 5 | Maximum Strength | Deepest configured Stockfish search |

If Stockfish cannot start, the app falls back to its built-in minimax engine (up to 3 plies).

## How to use

1. Open the [live website](https://arunan06.github.io/chess-coach/) on your phone or computer.
2. Pick a mode, clock and difficulty, then tap a piece and a dot (or drag the piece) to move.
3. After the game, open **My Game** for a move-by-move lesson.
4. Visit **Lessons** to learn openings, tactics, endgames and mating patterns.

**Analyze a chess.com game:** open the game, tap **Share → PGN → Copy**, then in **My Game → Load another game** tap **Paste**.

## Run it locally

No build step is needed.

1. Download or clone this repository, keeping its files and folders together.
2. Open `index.html` in any modern browser.

## Deploy your own copy

1. Fork this repository.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then branch `main` and folder `/ (root)`.
4. Save, wait a minute or two, and open `https://YOUR-USERNAME.github.io/chess-coach/`.

## Tech

- Plain HTML, CSS and JavaScript, split into focused files under `js/`
- [chess.js](https://github.com/jhlywa/chess.js) v0.10.3 (BSD licence), bundled for move rules
- `js/ai.js` contains opponent personalities, evaluation and opening-book logic
- `js/coach.js` contains Stockfish integration and game analysis
- `js/app.js` contains the UI, gameplay, lessons and browser storage
- Custom minimax search with alpha-beta pruning as the built-in fallback
- Bundled Stockfish worker data, loaded only when engine analysis is first needed
- Web Audio API for sounds, and `localStorage` for saves, history and settings

## Limitations

- The engine is not Stockfish, so it is a learning opponent rather than a top engine.
- Game review uses a 3-move search, so it catches tactics and blunders but can miss deeper ideas.
- The app can't download games from chess.com by itself. Paste the PGN instead.
- Saved games and history are stored in your browser, so clearing site data removes them.

## Credits

Move generation and rules by [chess.js](https://github.com/jhlywa/chess.js) by Jeff Hlywa.
