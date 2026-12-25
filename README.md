# Chess Coach

[![Live demo](https://img.shields.io/badge/demo-live-467b50)](https://arunan06.github.io/chess-coach/)

A browser-based chess practice and analysis app. Play a local computer opponent or another person, review games with engine analysis, and work through interactive lessons. The app is static: it has no server, account system, cloud AI service, or required API key.

**Play:** [arunan06.github.io/chess-coach](https://arunan06.github.io/chess-coach/)

## Screenshots

Screenshots are included.
<img width="1880" height="915" alt="Screenshot 2026-12-25 175637" src="https://github.com/user-attachments/assets/3b4c22ba-1600-497b-8036-23ac266b9d6f" />
<img width="1577" height="911" alt="Screenshot 2026-12-25 175702" src="https://github.com/user-attachments/assets/d525e1a9-61b4-4f18-8f43-4f1e5945300a" />



## Features

- Play against the computer or locally against another person.
- Choose from five computer strength settings and six opponent styles.
- Move pieces by touch, drag-and-drop, or keyboard; promotion supports queen, rook, bishop, and knight.
- Use clocks, undo/redo, board flip, sound, resign, and draw controls.
- Get move suggestions, position evaluation, move feedback, and game review from the browser chess engine.
- Review a played game or paste a PGN for analysis; replay individual moves and try positions again.
- Learn with guided opening, middlegame, endgame, and checkmate lessons.
- Import/export FEN and PGN, resume an autosaved game, and browse local game history and statistics.
- Choose automatic, light, or dark appearance and a board color scheme.

## Technology

- Semantic HTML, CSS, and vanilla JavaScript; no build system or package manager is required.
- [chess.js](https://github.com/jhlywa/chess.js) (bundled locally) validates moves, parses PGN, and manages positions.
- Stockfish is bundled in compressed form in `index.html` and started locally in a Web Worker for stronger play and analysis. The app can fall back to its built-in search when the worker cannot start.
- Browser APIs: Web Workers, `DecompressionStream`, `localStorage`, Web Audio, and the Clipboard API where available.

## How the coach works

There is **no remote AI agent or LLM integration** in this repository, and an open-ended AI chat feature is not implemented. Computer play, hints, evaluations, and game analysis run in the browser using the bundled chess engine; the app adds concise, rule-based explanations around engine results. When the Stockfish worker is unavailable, the built-in search can still provide a move, but deeper engine analysis may be unavailable or less strong. No position or game is sent to a server by the app.

For a computer game, choose your side, strength, and opponent style, then make a move. The coach analyzes the resulting position and presents a verdict, a stronger alternative when appropriate, and a short explanation. In **My Game**, the app can review the current or a completed game. To review an online game, copy its PGN from the chess site and paste it into the PGN importer; this app does not download games from chess.com or lichess links.

## Project structure

```text
.
├── index.html             # App markup and compressed Stockfish worker payload
├── .env.example           # Documents that no environment variables are used
├── assets/
│   ├── app.js             # Game state, engine integration, coaching, lessons, and storage
│   ├── styles.css         # Responsive layout, board, themes, and components
│   └── vendor/
│       └── chess.js       # Bundled chess rules and PGN/FEN support
└── README.md
```

### Architecture notes

The app loads `assets/app.js` from the HTML entry point. `chess.js` supplies legal moves and notation. The Stockfish payload is decompressed by the browser and runs in a Web Worker, keeping its search off the UI thread. Game preferences, statistics, and history are stored in the browser's `localStorage`; there is no backend or database.

## Run locally

### Prerequisites

- A modern browser with JavaScript enabled. For Stockfish-backed analysis, use a browser that supports Web Workers, Blob workers, and `DecompressionStream`.
- Python 3 or another simple static HTTP server (optional if you are hosting the files already).

### Install and start

```sh
git clone https://github.com/arunan06/chess-coach.git
cd chess-coach
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000). No dependencies need to be installed and no build step is required.

## Configuration and API

The current app does not read environment variables, call a backend, or use external API credentials. No API setup is needed. `.env.example` documents this intentionally empty configuration; do not add frontend API keys.

## Contributing

1. Fork the repository and create a branch for your change.
2. Keep the app dependency-free unless a dependency is necessary and documented.
3. Test the affected game flows in a browser, including a narrow/mobile viewport where relevant.
4. Open a pull request describing the behavior change and how it was checked.

## Future improvements

- Add automated tests for game controls, importing, persistence, and analysis.
- Add bundled screenshots and a short accessible walkthrough.
- Consider optional backend or LLM coaching only as an explicitly configured integration, with secrets kept server-side and clear privacy controls.
