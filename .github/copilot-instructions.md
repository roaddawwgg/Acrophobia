# Copilot Workspace Instructions

## What this repo is
- A multiplayer browser game clone called **Acrophobia**.
- The main app is a Node/Express/Socket.io server in `server.js` serving a plain HTML/JS client from `public/`.
- The root package has a single run script: `npm start`.

## Key files and areas
- `server.js`: game state, Socket.io event handling, round flow, and static file serving.
- `public/index.html`: vanilla browser UI entrypoint.
- `public/client.js`: client-side game logic, socket events, phase handling, vote UI, and chat.
- `public/style.css`: front-end styling.
- `package.json`: root dependency and start command.
- `ACRO/`, `acrofun/`, and `acrofunapp/`: separate Capacitor/Vite app scaffolds present in the workspace.

## How to work here
- Prefer changes to the root server + `public/` client unless the user explicitly asks for the Capacitor sub-apps.
- This repo is not a React/Vue project; the main client is plain JavaScript and HTML.
- There is currently no test command in the root workspace; do not assume automated tests exist.
- `npm install` followed by `npm start` is the normal local run flow.

## What to look for
- Game phases are managed in `server.js`: `LOBBY`, `ACRONYM`, `VOTING`, `RESULTS`.
- Socket events include `gameState`, `chat`, `submitAcronym`, `vote`, and `round` transitions.
- The client uses DOM manipulation and event listeners rather than a framework.

## Agent behavior
- Link to existing docs rather than copying them. The root README is the primary doc, and each Capacitor folder also includes its own README.
- If the user asks for feature work, focus on gameplay flow, socket event consistency, and UI state handling.
- If asked for broader architecture or tooling, mention the separate Capacitor/Vite folders as candidate mobile/portable app shells.

## Example prompts
- "Help me add a new game phase after voting in `server.js` and update the `public/client.js` UI accordingly."
- "Refactor `public/client.js` so vote selection is keyboard-accessible and submission errors are clearer."
- "Explain how the Socket.io state is shared between `server.js` and `public/client.js`."
- "Update the lobby flow to show a ready button when at least two players have joined."
