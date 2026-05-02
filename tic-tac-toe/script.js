const boardElement = document.getElementById('board');
const cells = document.querySelectorAll('.cell');
const statusMessage = document.getElementById('status-message');
const restartBtn = document.getElementById('restart-btn');
const difficultySelect = document.getElementById('difficulty');

let board = ['', '', '', '', '', '', '', '', ''];
let gameActive = true;
let currentPlayer = 'X'; // Human is always X

const winPatterns = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // Cols
    [0, 4, 8], [2, 4, 6]             // Diagonals
];

function handleCellClick(e) {
    const cell = e.target;
    const index = parseInt(cell.getAttribute('data-index'));

    if (board[index] !== '' || !gameActive || currentPlayer !== 'X') return;

    makeMove(index, 'X');
    
    if (gameActive) {
        currentPlayer = 'O';
        statusMessage.textContent = "AI is thinking...";
        statusMessage.style.color = "var(--o-color)";
        setTimeout(makeAIMove, 500); // Simulate thought process
    }
}

function makeMove(index, player) {
    board[index] = player;
    cells[index].textContent = player;
    cells[index].classList.add(player.toLowerCase());
    
    checkWin(player);
}

function makeAIMove() {
    if (!gameActive) return;

    const difficulty = difficultySelect.value;
    let moveIndex;

    if (difficulty === 'easy') {
        moveIndex = getRandomMove();
    } else {
        moveIndex = getBestMove();
    }

    if (moveIndex !== -1) {
        makeMove(moveIndex, 'O');
        if (gameActive) {
            currentPlayer = 'X';
            statusMessage.textContent = "Your turn! (You are X)";
            statusMessage.style.color = "var(--text-muted)";
        }
    }
}

function getRandomMove() {
    const emptyIndices = board.map((val, idx) => val === '' ? idx : -1).filter(val => val !== -1);
    if (emptyIndices.length === 0) return -1;
    return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
}

function getBestMove() {
    let bestScore = -Infinity;
    let move = -1;
    
    for (let i = 0; i < board.length; i++) {
        if (board[i] === '') {
            board[i] = 'O';
            let score = minimax(board, 0, false);
            board[i] = '';
            if (score > bestScore) {
                bestScore = score;
                move = i;
            }
        }
    }
    return move !== -1 ? move : getRandomMove();
}

const scores = {
    'O': 10,
    'X': -10,
    'tie': 0
};

function minimax(boardState, depth, isMaximizing) {
    let result = checkWinnerForMinimax();
    if (result !== null) {
        return scores[result] - depth; // Prefer faster wins
    }

    if (isMaximizing) {
        let bestScore = -Infinity;
        for (let i = 0; i < boardState.length; i++) {
            if (boardState[i] === '') {
                boardState[i] = 'O';
                let score = minimax(boardState, depth + 1, false);
                boardState[i] = '';
                bestScore = Math.max(score, bestScore);
            }
        }
        return bestScore;
    } else {
        let bestScore = Infinity;
        for (let i = 0; i < boardState.length; i++) {
            if (boardState[i] === '') {
                boardState[i] = 'X';
                let score = minimax(boardState, depth + 1, true);
                boardState[i] = '';
                bestScore = Math.min(score, bestScore);
            }
        }
        return bestScore;
    }
}

function checkWinnerForMinimax() {
    for (let i = 0; i < winPatterns.length; i++) {
        const [a, b, c] = winPatterns[i];
        if (board[a] && board[a] === board[b] && board[a] === board[c]) {
            return board[a];
        }
    }
    if (!board.includes('')) return 'tie';
    return null;
}

function checkWin(player) {
    let roundWon = false;
    let winningLine = [];

    for (let i = 0; i < winPatterns.length; i++) {
        const [a, b, c] = winPatterns[i];
        if (board[a] && board[a] === board[b] && board[a] === board[c]) {
            roundWon = true;
            winningLine = [a, b, c];
            break;
        }
    }

    if (roundWon) {
        statusMessage.textContent = player === 'X' ? 'You win! 🎉' : 'AI wins! 🤖';
        statusMessage.style.color = player === 'X' ? 'var(--x-color)' : 'var(--o-color)';
        gameActive = false;
        
        // Highlight winning cells
        winningLine.forEach(index => {
            cells[index].classList.add('winner');
        });
        return;
    }

    if (!board.includes('')) {
        statusMessage.textContent = 'It\'s a Draw! 🤝';
        statusMessage.style.color = 'white';
        gameActive = false;
        return;
    }
}

function restartGame() {
    board = ['', '', '', '', '', '', '', '', ''];
    gameActive = true;
    currentPlayer = 'X';
    statusMessage.textContent = "Your turn! (You are X)";
    statusMessage.style.color = "var(--text-muted)";
    
    cells.forEach(cell => {
        cell.textContent = '';
        cell.classList.remove('x', 'o', 'winner');
    });
}

cells.forEach(cell => cell.addEventListener('click', handleCellClick));
restartBtn.addEventListener('click', restartGame);
