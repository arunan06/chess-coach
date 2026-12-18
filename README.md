[README.md](https://github.com/user-attachments/files/36535337/README.md)
# ♞ Chess Coach

A mobile-friendly chess trainer that runs in the browser. No install, no backend, just one `index.html` file.

**Live demo:**https://arunan06.github.io/chess-coach/

## Features

- **Play the computer** with 4 difficulty levels, using minimax search with alpha-beta pruning
- **2-player mode** on one device, with no analysis or hints
- **Chess clock** (1, 3, 5 or 10 minutes, or no clock)
- **Smooth play**: tap or drag pieces, animated moves, and sounds for move, capture, castling, check and checkmate
- **Coach and hints** in computer mode: plain-English explanations and a graded verdict for each of your moves
- **My Game**: replay your game on a board and learn from every move, with better moves suggested
- **Lessons**: board setup, opening, middlegame, endgame, and five checkmate patterns
- **PGN review**: paste a PGN from chess.com or lichess to analyze a game

## How to use

1. Open the live demo link on your phone or computer.
2. Choose a mode, clock and difficulty, then tap a piece and a dot (or drag the piece) to move.
3. After a game, open **My Game** to step through it with explanations.

To analyze a chess.com game: open it, tap **Share → PGN → Copy**, then paste it in **My Game → Load another game**.

## Deploy your own copy

1. Fork or download this repository.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then branch `main` and folder `/ (root)`.
4. Save, wait a minute or two, then open `https://YOUR-USERNAME.github.io/REPO-NAME/`.

## Tech

- Plain HTML, CSS and JavaScript in a single file
- [chess.js](https://github.com/jhlywa/chess.js) (loaded from a CDN) for move rules
- Custom evaluation function and alpha-beta search for the engine
- Web Audio API for sounds

## Limitations

- The engine searches up to 4 moves ahead, so it is strong for learning but not a full engine like Stockfish.
- Game review uses a 3-move search, so it catches tactics and blunders but can miss deeper ideas.
- The app can't fetch games from chess.com by itself. Paste the PGN instead.
