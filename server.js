const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

// Game State Definitions
const GamePhase = {
    LOBBY: 'LOBBY',
    ACRONYM: 'ACRONYM',
    VOTING: 'VOTING',
    RESULTS: 'RESULTS'
};

let gameState = {
    phase: GamePhase.LOBBY,
    players: {}, // socketId -> { name, score, id }
    currentAcronym: "",
    submissions: {}, // socketId -> string
    votes: {},       // socketId (voter) -> socketId (voted for)
    timer: 0,
    targetScore: 30
};

// Timer interval
let gameInterval = null;

function generateAcronym() {
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const length = Math.floor(Math.random() * 5) + 3; // 3 to 7 letters
    let acronym = "";
    for (let i = 0; i < length; i++) {
        acronym += letters.charAt(Math.floor(Math.random() * letters.length));
    }
    return acronym;
}

function broadcastState() {
    // We send a sanitized version of the state to clients
    // e.g. depending on phase we hide certain things

    let publicSubmissions = {};
    if (gameState.phase === GamePhase.VOTING || gameState.phase === GamePhase.RESULTS) {
        if (gameState.phase === GamePhase.VOTING) {
            // Send submissions anonymously
            let i = 1;
            for (const [id, sub] of Object.entries(gameState.submissions)) {
                if (sub.trim() !== '') {
                    publicSubmissions[id] = { text: sub, displayId: `Option ${i}` }; // Keep id as key for voting, but don't send author info
                    i++;
                }
            }
        } else {
            // In results, show authors
            for (const [id, sub] of Object.entries(gameState.submissions)) {
                publicSubmissions[id] = {
                    text: sub,
                    author: gameState.players[id] ? gameState.players[id].name : "Unknown",
                    votes: Object.values(gameState.votes).filter(votedId => votedId === id).length
                };
            }
        }
    }

    const stateToSend = {
        phase: gameState.phase,
        players: Object.values(gameState.players).map(p => ({ id: p.id, name: p.name, score: p.score })),
        currentAcronym: gameState.currentAcronym,
        timer: gameState.timer,
        submissions: publicSubmissions // Only populated during voting/results
    };

    io.emit('gameState', stateToSend);
}

function startRound() {
    gameState.phase = GamePhase.ACRONYM;
    gameState.currentAcronym = generateAcronym();
    gameState.submissions = {};
    gameState.votes = {};
    gameState.timer = 60; // 60 seconds to submit

    io.emit('chat', { sender: 'System', message: `New round! Acronym: ${gameState.currentAcronym}` });
    broadcastState();

    startTimer();
}

function startVoting() {
    gameState.phase = GamePhase.VOTING;
    gameState.timer = 30; // 30 seconds to vote

    io.emit('chat', { sender: 'System', message: 'Time is up! Cast your votes.' });
    broadcastState();

    startTimer();
}

function calculateScores() {
    const voteCounts = {};
    let maxVotes = 0;
    let winnerIds = [];

    // Tally votes
    for (const [voterId, votedForId] of Object.entries(gameState.votes)) {
        if (!voteCounts[votedForId]) voteCounts[votedForId] = 0;
        voteCounts[votedForId]++;

        // 1 point per vote
        if (gameState.players[votedForId]) {
            gameState.players[votedForId].score += 1;
        }
    }

    // Find winner(s) of the round
    for (const [id, count] of Object.entries(voteCounts)) {
        if (count > maxVotes) {
            maxVotes = count;
            winnerIds = [id];
        } else if (count === maxVotes && count > 0) {
            winnerIds.push(id);
        }
    }

    // Bonus: Voted for winner
    for (const [voterId, votedForId] of Object.entries(gameState.votes)) {
        if (winnerIds.includes(votedForId) && gameState.players[voterId]) {
            gameState.players[voterId].score += 1; // 1 bonus point for picking the winner
        }
    }

    // Note: Speed bonus and other complex rules could go here

    return winnerIds;
}

function showResults() {
    gameState.phase = GamePhase.RESULTS;
    gameState.timer = 15; // Show results for 15 seconds

    const winnerIds = calculateScores();

    if (winnerIds.length > 0) {
        const winnerNames = winnerIds.map(id => gameState.players[id] ? gameState.players[id].name : "Unknown");
        io.emit('chat', { sender: 'System', message: `Round over! Winners: ${winnerNames.join(', ')}` });
    } else {
        io.emit('chat', { sender: 'System', message: `Round over! No votes cast.` });
    }

    broadcastState();
    startTimer();

    // Check for game winner
    for (const p of Object.values(gameState.players)) {
        if (p.score >= gameState.targetScore) {
            io.emit('chat', { sender: 'System', message: `*** MATCH OVER! ${p.name} WINS! ***` });

            // Reset scores for next match
            for (const pid in gameState.players) {
                gameState.players[pid].score = 0;
            }
            gameState.phase = GamePhase.LOBBY;
            gameState.timer = 0;
            if (gameInterval) clearInterval(gameInterval);
            broadcastState(); // Broadcast lobby state
            return;
        }
    }
}

function startTimer() {
    if (gameInterval) clearInterval(gameInterval);

    gameInterval = setInterval(() => {
        gameState.timer--;
        if (gameState.timer % 5 === 0 || gameState.timer <= 10) {
            // Only broadcast timer updates every 5s, or every second if <= 10 to save bandwidth
            broadcastState();
        }

        if (gameState.timer <= 0) {
            clearInterval(gameInterval);
            if (gameState.phase === GamePhase.LOBBY) {
                startRound();
            } else if (gameState.phase === GamePhase.ACRONYM) {
                startVoting();
            } else if (gameState.phase === GamePhase.VOTING) {
                showResults();
            } else if (gameState.phase === GamePhase.RESULTS) {
                startRound(); // Loop back to acronym phase
            }
        }
    }, 1000);
}


io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    // Add new player
    gameState.players[socket.id] = {
        id: socket.id,
        name: `Player_${socket.id.substring(0, 4)}`,
        score: 0
    };

    socket.emit('chat', { sender: 'System', message: 'Welcome to Acrophobia!' });
    socket.broadcast.emit('chat', { sender: 'System', message: `${gameState.players[socket.id].name} joined.` });
    broadcastState();

    // If game is in lobby and we have enough players, start in 10s?
    // Let's just allow admin to start or auto-start if >= 3 players
    if (gameState.phase === GamePhase.LOBBY && Object.keys(gameState.players).length >= 1) {
        if (gameState.timer === 0) {
            gameState.timer = 10;
            io.emit('chat', { sender: 'System', message: 'Round starting in 10 seconds...' });
            broadcastState();
            startTimer();
            // Hook to transition to acronym phase happens in startTimer when logic finishes
        }
    }


    socket.on('setName', (name) => {
        const oldName = gameState.players[socket.id].name;
        gameState.players[socket.id].name = name.substring(0, 15); // limit length
        io.emit('chat', { sender: 'System', message: `${oldName} is now known as ${gameState.players[socket.id].name}` });
        broadcastState();
    });

    socket.on('chatMessage', (msg) => {
        if (msg === '~start' && gameState.phase === GamePhase.LOBBY) {
            io.emit('chat', { sender: 'System', message: 'Admin force started the round.' });
            if (gameInterval) clearInterval(gameInterval);
            startRound();
        } else {
            io.emit('chat', { sender: gameState.players[socket.id].name, message: msg });
        }
    });

    socket.on('submitAcronym', (submission) => {
        if (gameState.phase !== GamePhase.ACRONYM) return;

        // Basic validation: check if letters match
        const reqLetters = gameState.currentAcronym.toLowerCase();
        const words = submission.trim().split(/\s+/);

        let valid = true;
        if (words.length !== reqLetters.length) valid = false;
        else {
            for (let i = 0; i < reqLetters.length; i++) {
                if (words[i][0].toLowerCase() !== reqLetters[i]) {
                    valid = false;
                    break;
                }
            }
        }

        if (valid) {
            gameState.submissions[socket.id] = submission;
            socket.emit('chat', { sender: 'System', message: 'Submission accepted!' });
            // Broadcast state to show that this player has submitted (update UI)
            broadcastState();
        } else {
            socket.emit('chat', { sender: 'System', message: `Invalid submission! Must match: ${gameState.currentAcronym}` });
        }
    });

    socket.on('vote', (targetId) => {
        if (gameState.phase !== GamePhase.VOTING) return;
        if (targetId === socket.id) {
            socket.emit('chat', { sender: 'System', message: "You cannot vote for yourself!" });
            return;
        }
        if (!gameState.players[targetId]) return;

        gameState.votes[socket.id] = targetId;
        socket.emit('chat', { sender: 'System', message: "Vote registered!" });
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        const name = gameState.players[socket.id] ? gameState.players[socket.id].name : "Unknown";
        delete gameState.players[socket.id];
        delete gameState.submissions[socket.id];

        // Clean up votes involving this player
        delete gameState.votes[socket.id];
        for (const voter in gameState.votes) {
            if (gameState.votes[voter] === socket.id) {
                delete gameState.votes[voter];
            }
        }

        io.emit('chat', { sender: 'System', message: `${name} left.` });
        broadcastState();

        // If < 1 players remain and not in lobby, return to lobby?
        if (Object.keys(gameState.players).length < 1 && gameState.phase !== GamePhase.LOBBY) {
            if (gameInterval) clearInterval(gameInterval);
            gameState.phase = GamePhase.LOBBY;
            gameState.timer = 0;
            gameState.currentAcronym = "";
            io.emit('chat', { sender: 'System', message: 'Not enough players. Returning to lobby.' });
            broadcastState();
        }
    });
});

server.listen(PORT, () => {
    console.log(`Acrophobia Server listening on port ${PORT}`);
});
