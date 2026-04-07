const socket = io();

// UI Elements
const phaseBanner = document.getElementById('phase-banner');
const timerDisplay = document.getElementById('timer-display');
const acronymDisplay = document.getElementById('acronym-display');
const lettersDisplay = document.getElementById('letters');
const submissionArea = document.getElementById('submission-area');
const acronymInput = document.getElementById('acronym-input');
const submitBtn = document.getElementById('submit-btn');
const errorMsg = document.getElementById('error-msg');
const votingArea = document.getElementById('voting-area');
const optionsList = document.getElementById('options-list');
const resultsArea = document.getElementById('results-area');
const resultsList = document.getElementById('results-list');
const playerList = document.getElementById('player-list');
const chatMessages = document.getElementById('chat-messages');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');

let currentPhase = 'LOBBY';
let currentAcronym = '';
let hasSubmitted = false;
let hasVoted = false;

// Socket Events
socket.on('chat', (data) => {
    appendChatMessage(data.sender, data.message, data.sender === 'System');
});

socket.on('gameState', (state) => {
    updatePlayers(state.players);
    updateTimer(state.timer);

    // Handle Phase Transitions
    if (state.phase !== currentPhase) {
        currentPhase = state.phase;
        handlePhaseChange(state);
    }
});

function handlePhaseChange(state) {
    // Hide all areas first
    acronymDisplay.classList.add('hidden');
    submissionArea.classList.add('hidden');
    votingArea.classList.add('hidden');
    resultsArea.classList.add('hidden');
    timerDisplay.classList.remove('hidden');

    hasSubmitted = false;
    hasVoted = false;

    switch (state.phase) {
        case 'LOBBY':
            phaseBanner.textContent = "WAITING FOR PLAYERS (LOBBY)";
            timerDisplay.classList.add('hidden');
            acronymInput.value = '';
            break;

        case 'ACRONYM':
            phaseBanner.textContent = "SUBMIT YOUR PHRASE!";
            acronymDisplay.classList.remove('hidden');
            submissionArea.classList.remove('hidden');
            currentAcronym = state.currentAcronym;
            lettersDisplay.textContent = currentAcronym.split('').join(' ');
            acronymInput.value = '';
            errorMsg.classList.add('hidden');
            submitBtn.disabled = false;
            acronymInput.focus();
            break;

        case 'VOTING':
            phaseBanner.textContent = "TIME TO VOTE!";
            votingArea.classList.remove('hidden');
            updateVotingOptions(state.submissions);
            break;

        case 'RESULTS':
            phaseBanner.textContent = "ROUND RESULTS";
            resultsArea.classList.remove('hidden');
            updateResultsOptions(state.submissions);
            break;
    }
}

// UI Updaters
function updatePlayers(players) {
    playerList.innerHTML = '';
    // Sort by score
    players.sort((a, b) => b.score - a.score);

    players.forEach(p => {
        const li = document.createElement('li');
        li.className = 'player-item';

        const nameSpan = document.createElement('span');
        nameSpan.className = 'player-name';
        nameSpan.textContent = p.name + (p.id === socket.id ? " (You)" : "");

        const scoreSpan = document.createElement('span');
        scoreSpan.className = 'player-score';
        scoreSpan.textContent = p.score;

        li.appendChild(nameSpan);
        li.appendChild(scoreSpan);
        playerList.appendChild(li);
    });
}

function updateTimer(seconds) {
    timerDisplay.textContent = seconds;
    if (seconds <= 5 && seconds > 0) {
        timerDisplay.classList.add('danger');
    } else {
        timerDisplay.classList.remove('danger');
    }
}

function updateVotingOptions(submissions) {
    optionsList.innerHTML = '';
    if (!submissions || Object.keys(submissions).length === 0) {
        optionsList.innerHTML = "<li>No submissions this round!</li>";
        return;
    }

    Object.entries(submissions).forEach(([authorId, sub]) => {
        const li = document.createElement('li');
        li.className = 'vote-card';
        if (hasVoted) li.style.pointerEvents = 'none'; // Disable clicks if already voted

        const idSpan = document.createElement('span');
        idSpan.className = 'vote-id';
        idSpan.textContent = sub.displayId;

        const textSpan = document.createElement('span');
        textSpan.className = 'vote-text';
        textSpan.textContent = sub.text;

        li.appendChild(idSpan);
        li.appendChild(textSpan);

        li.addEventListener('click', () => {
            if (!hasVoted) {
                socket.emit('vote', authorId);
                hasVoted = true;
                li.classList.add('selected');
                document.querySelectorAll('.vote-card').forEach(el => el.style.pointerEvents = 'none');
            }
        });

        optionsList.appendChild(li);
    });
}

function updateResultsOptions(submissions) {
    resultsList.innerHTML = '';

    // Sort by votes
    const sortedSubs = Object.values(submissions || {}).sort((a, b) => b.votes - a.votes);

    sortedSubs.forEach(sub => {
        const li = document.createElement('li');
        li.className = 'result-card';

        const textSpan = document.createElement('div');
        textSpan.className = 'result-text';
        textSpan.textContent = sub.text;

        const authorSpan = document.createElement('span');
        authorSpan.className = 'result-author';
        authorSpan.textContent = `- ${sub.author}`;
        textSpan.appendChild(authorSpan);

        const votesSpan = document.createElement('div');
        votesSpan.className = 'result-votes';
        votesSpan.textContent = `${sub.votes} vote${sub.votes === 1 ? '' : 's'}`;

        li.appendChild(textSpan);
        li.appendChild(votesSpan);
        resultsList.appendChild(li);
    });
}

function appendChatMessage(sender, message, isSystem = false) {
    const div = document.createElement('div');
    div.className = `chat-line ${isSystem ? 'chat-system' : ''}`;

    const sSpan = document.createElement('span');
    sSpan.className = 'chat-sender';
    sSpan.textContent = isSystem ? '> ' : `[${sender}]`;

    const mSpan = document.createElement('span');
    mSpan.className = 'chat-text';
    mSpan.textContent = message;

    div.appendChild(sSpan);
    div.appendChild(mSpan);
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight; // Auto-scroll
}

// Input Handlers

// Acronym Submission
submitBtn.addEventListener('click', submitAcronym);
acronymInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') submitAcronym();
});

function submitAcronym() {
    if (hasSubmitted) return;
    const text = acronymInput.value.trim();
    if (text) {
        socket.emit('submitAcronym', text);
        // Optimistically lock UI, server re-validates
        hasSubmitted = true;
        submitBtn.disabled = true;
        acronymInput.disabled = true;
    }
}

// Listen for submission failure
socket.on('chat', (data) => {
    if (data.message.startsWith('Invalid submission')) {
        hasSubmitted = false;
        submitBtn.disabled = false;
        acronymInput.disabled = false;
        acronymInput.focus();
        errorMsg.classList.remove('hidden');
    } else if (data.message === 'Submission accepted!') {
        acronymInput.value = "Waiting for others...";
        errorMsg.classList.add('hidden');
    }
});

// Real-time basic validation on input to hide error msg
acronymInput.addEventListener('input', () => {
    errorMsg.classList.add('hidden');
});

// Chat Submission
chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;

    if (text.startsWith('~name ')) {
        const newName = text.substring(6);
        socket.emit('setName', newName);
    } else {
        socket.emit('chatMessage', text);
    }
    chatInput.value = '';
});
