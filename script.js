class GomokuGame {
    constructor() {
        this.boardSize = 15;
        this.board = [];
        this.currentPlayer = 'black'; // 'black' 或 'white'
        this.gameOver = false;
        this.winner = null;
        
        this.gameBoard = document.getElementById('gameBoard');
        this.currentPlayerIndicator = document.getElementById('currentPlayer');
        this.gameStatus = document.getElementById('gameStatus');
        this.restartBtn = document.getElementById('restartBtn');
        
        this.init();
    }
    
    init() {
        this.createBoard();
        this.setupEventListeners();
        this.updateDisplay();
    }
    
    createBoard() {
        // 初始化棋盤陣列 (15x15)
        this.board = Array(this.boardSize).fill().map(() => Array(this.boardSize).fill(null));
        
        // 創建棋盤HTML (16x16網格，每個交叉點代表一個位置)
        this.gameBoard.innerHTML = '';
        const boardGrid = document.createElement('div');
        boardGrid.className = 'board-grid';
        
        // 創建16x16的網格，但只有15x15的交叉點可以下棋
        for (let row = 0; row < 16; row++) {
            for (let col = 0; col < 16; col++) {
                const cell = document.createElement('div');
                cell.className = 'cell';
                
                // 只有邊緣的交叉點可以下棋 (0-14的範圍)
                if (row < 15 && col < 15) {
                    cell.dataset.row = row;
                    cell.dataset.col = col;
                    // 根據遊戲狀態設置游標
                    this.updateCellCursor(cell);
                } else {
                    cell.style.cursor = 'default';
                }
                
                boardGrid.appendChild(cell);
            }
        }
        
        this.gameBoard.appendChild(boardGrid);
    }
    
    setupEventListeners() {
        // 棋盤點擊事件
        this.gameBoard.addEventListener('click', (e) => {
            if (e.target.classList.contains('cell')) {
                this.handleCellClick(e.target);
            }
        });
        
        // 重新開始按鈕
        this.restartBtn.addEventListener('click', () => {
            this.restart();
        });
    }
    
    handleCellClick(cell) {
        if (this.gameOver) return;
        
        const row = parseInt(cell.dataset.row);
        const col = parseInt(cell.dataset.col);
        
        // 檢查位置是否已被佔用
        if (this.board[row][col] !== null) return;
        
        // 檢查雙活三規則（僅對黑子適用）
        if (this.currentPlayer === 'black' && this.wouldCreateDoubleLiveThree(row, col)) {
            alert('黑子不能形成雙活三！');
            return;
        }
        
        // 放置棋子
        this.placeStone(row, col);
        
        // 檢查是否獲勝
        if (this.checkWin(row, col)) {
            this.gameOver = true;
            this.winner = this.currentPlayer;
            this.updateDisplay();
            return;
        }
        
        // 檢查是否平局
        if (this.checkDraw()) {
            this.gameOver = true;
            this.winner = 'draw';
            this.updateDisplay();
            return;
        }
        
        // 切換玩家
        this.currentPlayer = this.currentPlayer === 'black' ? 'white' : 'black';
        this.updateDisplay();
    }
    
    placeStone(row, col) {
        // 更新棋盤陣列
        this.board[row][col] = this.currentPlayer;
        
        // 創建棋子元素
        const stone = document.createElement('div');
        stone.className = `stone ${this.currentPlayer} animate`;
        
        // 找到對應的格子並添加棋子
        const cell = this.gameBoard.querySelector(`[data-row="${row}"][data-col="${col}"]`);
        cell.appendChild(stone);
        cell.classList.add('occupied');
        
        // 立即更新該格子的游標狀態
        this.updateCellCursor(cell);
        
        // 移除動畫類
        setTimeout(() => {
            stone.classList.remove('animate');
        }, 300);
    }
    
    checkWin(row, col) {
        const directions = [
            [0, 1],   // 水平
            [1, 0],   // 垂直
            [1, 1],   // 對角線
            [1, -1]   // 反對角線
        ];
        
        const player = this.board[row][col];
        
        for (const [dx, dy] of directions) {
            let count = 1;
            
            // 正向檢查
            for (let i = 1; i < 5; i++) {
                const newRow = row + i * dx;
                const newCol = col + i * dy;
                
                if (this.isValidPosition(newRow, newCol) && this.board[newRow][newCol] === player) {
                    count++;
                } else {
                    break;
                }
            }
            
            // 反向檢查
            for (let i = 1; i < 5; i++) {
                const newRow = row - i * dx;
                const newCol = col - i * dy;
                
                if (this.isValidPosition(newRow, newCol) && this.board[newRow][newCol] === player) {
                    count++;
                } else {
                    break;
                }
            }
            
            if (count >= 5) {
                return true;
            }
        }
        
        return false;
    }
    
    isValidPosition(row, col) {
        return row >= 0 && row < this.boardSize && col >= 0 && col < this.boardSize;
    }
    
    checkDraw() {
        for (let row = 0; row < this.boardSize; row++) {
            for (let col = 0; col < this.boardSize; col++) {
                if (this.board[row][col] === null) {
                    return false;
                }
            }
        }
        return true;
    }
    
    // 檢查是否會形成雙活三
    wouldCreateDoubleLiveThree(row, col) {
        // 模擬在此位置放置棋子
        this.board[row][col] = this.currentPlayer;
        
        // 計算活三的數量
        const liveThreeCount = this.countLiveThrees(row, col);
        
        // 恢復棋盤狀態
        this.board[row][col] = null;
        
        // 如果活三數量大於等於2，則為雙活三
        return liveThreeCount >= 2;
    }
    
    // 計算指定位置周圍的活三數量
    countLiveThrees(row, col) {
        const directions = [
            [0, 1],   // 水平
            [1, 0],   // 垂直
            [1, 1],   // 對角線
            [1, -1]   // 反對角線
        ];
        
        let liveThreeCount = 0;
        
        for (const [dx, dy] of directions) {
            if (this.isLiveThree(row, col, dx, dy)) {
                liveThreeCount++;
            }
        }
        
        return liveThreeCount;
    }
    
    // 檢查指定方向是否為活三
    isLiveThree(row, col, dx, dy) {
        const player = this.board[row][col];
        
        // 檢查正向
        let forwardCount = 0;
        let forwardSpace = 0;
        let forwardBlocked = false;
        
        for (let i = 1; i <= 4; i++) {
            const newRow = row + i * dx;
            const newCol = col + i * dy;
            
            if (!this.isValidPosition(newRow, newCol)) {
                forwardBlocked = true;
                break;
            }
            
            if (this.board[newRow][newCol] === player) {
                forwardCount++;
            } else if (this.board[newRow][newCol] === null) {
                forwardSpace++;
                break;
            } else {
                forwardBlocked = true;
                break;
            }
        }
        
        // 檢查反向
        let backwardCount = 0;
        let backwardSpace = 0;
        let backwardBlocked = false;
        
        for (let i = 1; i <= 4; i++) {
            const newRow = row - i * dx;
            const newCol = col - i * dy;
            
            if (!this.isValidPosition(newRow, newCol)) {
                backwardBlocked = true;
                break;
            }
            
            if (this.board[newRow][newCol] === player) {
                backwardCount++;
            } else if (this.board[newRow][newCol] === null) {
                backwardSpace++;
                break;
            } else {
                backwardBlocked = true;
                break;
            }
        }
        
        // 計算總棋子數和空位數
        const totalCount = forwardCount + backwardCount + 1; // +1 是當前位置的棋子
        const totalSpace = forwardSpace + backwardSpace;
        
        // 活三的定義：三個連續的己方棋子，兩端都有空位（不被對手棋子阻擋）
        // 必須至少有兩個空位，且兩端都不能被完全阻擋
        return totalCount === 3 && totalSpace >= 2 && !(forwardBlocked && backwardBlocked);
    }
    
    updateDisplay() {
        // 更新當前玩家指示器
        this.currentPlayerIndicator.textContent = this.currentPlayer === 'black' ? '黑子' : '白子';
        this.currentPlayerIndicator.className = `player-indicator ${this.currentPlayer} active`;
        
        // 更新所有格子的游標狀態
        this.updateAllCellCursors();
        
        // 更新遊戲狀態
        if (this.gameOver) {
            if (this.winner === 'draw') {
                this.gameStatus.innerHTML = '<p>遊戲結束！平局</p>';
            } else {
                const winnerText = this.winner === 'black' ? '黑子' : '白子';
                this.gameStatus.innerHTML = `<p>恭喜！${winnerText}獲勝！</p>`;
                this.gameStatus.classList.add('winner');
            }
        } else {
            const playerText = this.currentPlayer === 'black' ? '黑子' : '白子';
            this.gameStatus.innerHTML = `<p>輪到 ${playerText} 下棋</p>`;
            this.gameStatus.classList.remove('winner');
        }
    }
    
    // 更新單個格子的游標狀態
    updateCellCursor(cell) {
        if (this.gameOver) {
            cell.style.cursor = 'default';
            return;
        }
        
        const row = parseInt(cell.dataset.row);
        const col = parseInt(cell.dataset.col);
        
        const oldCursor = cell.style.cursor;
        let newCursor;
        
        // 只基於棋盤陣列狀態設置游標
        if (this.board[row][col] !== null) {
            newCursor = 'not-allowed';
        } else {
            newCursor = 'pointer';
        }
        
        cell.style.cursor = newCursor;
        
        // 調試信息
        if (oldCursor !== newCursor) {
            console.log(`格子 [${row},${col}] 游標: ${oldCursor} → ${newCursor}, 棋盤狀態: ${this.board[row][col]}`);
        }
    }
    
    // 更新所有格子的游標狀態
    updateAllCellCursors() {
        const cells = this.gameBoard.querySelectorAll('.cell[data-row][data-col]');
        console.log(`找到 ${cells.length} 個可下棋的格子`);
        cells.forEach(cell => {
            this.updateCellCursor(cell);
        });
    }
    
    restart() {
        this.board = [];
        this.currentPlayer = 'black';
        this.gameOver = false;
        this.winner = null;
        
        this.createBoard();
        this.updateDisplay();
    }
}

// 當頁面加載完成後初始化遊戲
document.addEventListener('DOMContentLoaded', () => {
    new GomokuGame();
}); 