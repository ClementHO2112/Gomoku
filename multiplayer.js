class MultiplayerGomoku {
    constructor() {
        this.socket = null;
        this.boardSize = 15;
        this.board = [];
        this.currentPlayer = 0;
        this.gameOver = false;
        this.winner = null;
        this.myPlayerId = null;
        this.myColor = null;
        this.currentRoom = null;
        this.isMyTurn = false;
        this.serverConnected = false;
        
        // DOM 元素
        this.gameSetup = document.getElementById('gameSetup');
        this.gameMain = document.getElementById('gameMain');
        this.connectionStatus = document.getElementById('connectionStatus');
        this.roomInfo = document.getElementById('roomInfo');
        this.roomId = document.getElementById('roomId');
        this.playerColor = document.getElementById('playerColor');
        this.serverInput = document.getElementById('serverInput');
        this.portInput = document.getElementById('portInput');
        this.connectBtn = document.getElementById('connectBtn');
        this.disconnectBtn = document.getElementById('disconnectBtn');
        this.serverInfo = document.getElementById('serverInfo');
        this.serverIP = document.getElementById('serverIP');
        this.serverPort = document.getElementById('serverPort');
        this.serverStatus = document.getElementById('serverStatus');
        this.roomConfig = document.getElementById('roomConfig');
        this.roomInput = document.getElementById('roomInput');
        this.joinBtn = document.getElementById('joinBtn');
        this.createBtn = document.getElementById('createBtn');
        this.roomList = document.getElementById('roomList');
        this.gameBoard = document.getElementById('gameBoard');
        this.currentPlayerIndicator = document.getElementById('currentPlayer');
        this.gameStatus = document.getElementById('gameStatus');
        this.restartBtn = document.getElementById('restartBtn');
        this.leaveBtn = document.getElementById('leaveBtn');
        if (!this.leaveBtn) {
            console.error('找不到離開房間按鈕');
        } else {
            console.log('成功找到離開房間按鈕');
        }
        
        this.init();
    }
    
    init() {
        // 確保所有 DOM 元素都已加載
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                this.setupSocketEvents();
                this.setupEventListeners();
                this.loadRoomList();
                this.autoConnectToServer();
            });
        } else {
            this.setupSocketEvents();
            this.setupEventListeners();
            this.loadRoomList();
            this.autoConnectToServer();
        }
    }
    
    setupSocketEvents() {
        if (!this.socket) return;
        
        // 連接事件
        this.socket.on('connect', () => {
            this.serverConnected = true;
            this.updateConnectionStatus('connected', '已連接');
            this.updateServerStatus('已連接');
            this.showRoomConfig();
            console.log('已連接到服務器');
        });
        
        this.socket.on('disconnect', () => {
            this.serverConnected = false;
            this.updateConnectionStatus('disconnected', '連接斷開');
            this.updateServerStatus('連接斷開');
            this.hideRoomConfig();
            console.log('與服務器斷開連接');
        });
        
        this.socket.on('connect_error', (error) => {
            this.serverConnected = false;
            this.updateConnectionStatus('error', '連接失敗');
            this.updateServerStatus('連接失敗');
            this.hideRoomConfig();
            alert(`連接服務器失敗: ${error.message}`);
            console.error('連接服務器失敗:', error);
        });
        
        // 遊戲事件
        this.socket.on('playerJoined', (data) => {
            this.myPlayerId = data.playerId;
            this.myColor = data.color;
            this.playerColor.textContent = data.color === 'black' ? '黑子' : '白子';
            console.log(`加入遊戲，玩家ID: ${data.playerId}, 顏色: ${data.color}`);
        });
        
        this.socket.on('gameUpdate', (data) => {
            this.board = data.board;
            this.currentPlayer = data.currentPlayer;
            this.gameOver = data.gameOver;
            this.isMyTurn = this.myPlayerId === this.currentPlayer;
            this.updateDisplay();
            this.createBoard();
            
            if (data.players === 1) {
                this.gameStatus.innerHTML = '<p>等待對手加入...</p>';
            } else {
                this.gameStatus.innerHTML = `<p>遊戲開始！${this.isMyTurn ? '輪到您下棋' : '等待對手下棋'}</p>`;
            }
        });
        
        this.socket.on('moveMade', (data) => {
            this.board = data.board;
            this.currentPlayer = data.currentPlayer;
            this.gameOver = data.gameOver;
            this.winner = data.winner;
            this.isMyTurn = this.myPlayerId === this.currentPlayer;
            
            this.updateDisplay();
            this.placeStone(data.row, data.col, data.player === 0 ? 'black' : 'white');
            
            // 更新所有格子的游標狀態
            this.updateAllCellCursors();
            
            if (this.gameOver) {
                if (this.winner === 'draw') {
                    this.gameStatus.innerHTML = '<p>遊戲結束！平局</p>';
                } else {
                    const winnerText = this.winner === 0 ? '黑子' : '白子';
                    this.gameStatus.innerHTML = `<p>恭喜！${winnerText}獲勝！</p>`;
                }
            } else {
                this.gameStatus.innerHTML = `<p>${this.isMyTurn ? '輪到您下棋' : '等待對手下棋'}</p>`;
            }
        });
        
        this.socket.on('gameReset', (data) => {
            this.board = data.board;
            this.currentPlayer = data.currentPlayer;
            this.gameOver = data.gameOver;
            this.isMyTurn = this.myPlayerId === this.currentPlayer;
            
            this.updateDisplay();
            this.createBoard();
            this.gameStatus.innerHTML = '<p>遊戲重新開始！</p>';
        });
        
        this.socket.on('playerLeft', (data) => {
            this.gameStatus.innerHTML = `<p>${data.message}</p>`;
        });
        
        this.socket.on('roomFull', (data) => {
            alert(data.message);
        });
        
        this.socket.on('invalidMove', (data) => {
            alert(data.message);
        });
    }
    
    setupEventListeners() {
        // 連接到服務器
        this.connectBtn.addEventListener('click', () => {
            this.connectToServer();
        });
        
        // 斷開服務器連接
        this.disconnectBtn.addEventListener('click', () => {
            this.disconnectFromServer();
        });
        
        // 加入房間
        this.joinBtn.addEventListener('click', () => {
            const roomId = this.roomInput.value.trim();
            if (roomId) {
                this.joinRoom(roomId);
            }
        });
        
        // 創建房間
        this.createBtn.addEventListener('click', () => {
            const roomId = 'room' + Date.now();
            this.roomInput.value = roomId;
            this.joinRoom(roomId);
        });
        
        // 重新開始
        this.restartBtn.addEventListener('click', () => {
            if (this.socket) {
                this.socket.emit('resetGame');
            }
        });
        
        // 離開房間
        this.leaveBtn.addEventListener('click', () => {
            console.log('離開房間按鈕被點擊');
            this.leaveRoom();
        });
        
        // 按Enter連接服務器
        this.serverInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.connectBtn.click();
            }
        });
        
        // 按Enter加入房間
        this.roomInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.joinBtn.click();
            }
        });
    }
    
    autoConnectToServer() {
        // 自動連接到當前頁面所在的服務器
        try {
            // 更新連接狀態為連接中
            this.updateConnectionStatus('connecting', '自動連接中...');
            
            // 斷開現有連接
            if (this.socket) {
                this.socket.disconnect();
            }
            
            // 使用當前頁面的協議、主機和端口
            const currentUrl = window.location;
            const serverUrl = `${currentUrl.protocol}//${currentUrl.host}`;
            
            // 創建新的連接
            this.socket = io(serverUrl);
            
            // 設置連接事件
            this.setupSocketEvents();
            
            // 更新UI - 隱藏服務器配置，顯示連接信息
            const serverConfig = document.getElementById('serverConfig');
            if (serverConfig) {
                serverConfig.style.display = 'none';
            }
            this.connectBtn.style.display = 'none';
            this.disconnectBtn.style.display = 'inline-block';
            this.serverInfo.style.display = 'block';
            this.serverIP.textContent = currentUrl.hostname;
            this.serverPort.textContent = currentUrl.port || (currentUrl.protocol === 'https:' ? '443' : '80');
            this.updateServerStatus('連接中...');
            
            console.log(`自動連接到服務器: ${serverUrl}`);
        } catch (error) {
            console.error('自動連接失敗:', error);
            // 如果自動連接失敗，顯示手動連接選項
            this.updateConnectionStatus('error', '自動連接失敗');
            this.showManualConnection();
        }
    }
    
    showManualConnection() {
        // 顯示手動連接選項
        const serverConfig = document.getElementById('serverConfig');
        if (serverConfig) {
            serverConfig.style.display = 'block';
        }
        this.connectBtn.style.display = 'inline-block';
        this.disconnectBtn.style.display = 'none';
        this.serverInfo.style.display = 'none';
        this.hideRoomConfig();
    }
    
    connectToServer() {
        const serverAddress = this.serverInput.value.trim();
        const port = this.portInput.value.trim();
        
        if (!serverAddress || !port) {
            alert('請輸入服務器地址和端口');
            return;
        }
        
        try {
            // 斷開現有連接
            if (this.socket) {
                this.socket.disconnect();
            }
            
            // 創建新的連接
            const serverUrl = `http://${serverAddress}:${port}`;
            this.socket = io(serverUrl);
            
            // 設置連接事件
            this.setupSocketEvents();
            
            // 更新UI
            const serverConfig = document.getElementById('serverConfig');
            if (serverConfig) {
                serverConfig.style.display = 'none';
            }
            this.connectBtn.style.display = 'none';
            this.disconnectBtn.style.display = 'inline-block';
            this.serverInfo.style.display = 'block';
            this.serverIP.textContent = serverAddress;
            this.serverPort.textContent = port;
            this.updateServerStatus('連接中...');
            
            console.log(`嘗試連接到服務器: ${serverUrl}`);
        } catch (error) {
            alert(`連接失敗: ${error.message}`);
            console.error('連接失敗:', error);
        }
    }
    
    disconnectFromServer() {
        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
        }
        
        this.serverConnected = false;
        this.currentRoom = null;
        this.myPlayerId = null;
        this.myColor = null;
        
        // 更新UI - 顯示服務器配置選項
        const serverConfig = document.getElementById('serverConfig');
        if (serverConfig) {
            serverConfig.style.display = 'block';
        }
        this.connectBtn.style.display = 'inline-block';
        this.disconnectBtn.style.display = 'none';
        this.serverInfo.style.display = 'none';
        this.roomConfig.style.display = 'none';
        this.gameSetup.style.display = 'block';
        this.gameMain.style.display = 'none';
        this.roomInfo.style.display = 'none';
        
        this.updateConnectionStatus('disconnected', '未連接');
        this.updateServerStatus('未連接');
        
        console.log('已斷開服務器連接');
    }
    
    showRoomConfig() {
        this.roomConfig.style.display = 'block';
        this.loadRoomList();
    }
    
    hideRoomConfig() {
        this.roomConfig.style.display = 'none';
    }
    
    joinRoom(roomId) {
        if (!this.socket || !this.serverConnected) {
            alert('請先連接到服務器');
            return;
        }
        
        this.socket.emit('joinRoom', roomId);
        this.currentRoom = roomId;
        this.roomId.textContent = roomId;
        
        this.gameSetup.style.display = 'none';
        this.gameMain.style.display = 'block';
        this.roomInfo.style.display = 'block';
    }
    
    leaveRoom() {
        if (this.socket && this.currentRoom) {
            this.socket.emit('leaveRoom');
        }
        
        this.currentRoom = null;
        this.myPlayerId = null;
        this.myColor = null;
        
        // 更新UI - 保持房間配置可見
        this.gameSetup.style.display = 'block';
        this.gameMain.style.display = 'none';
        this.roomInfo.style.display = 'none';
        
        // 確保房間配置區域保持顯示
        if (this.serverConnected) {
            this.roomConfig.style.display = 'block';
        }
        
        this.loadRoomList();
        
        // 強制重新計算布局
        this.gameSetup.offsetHeight;
        
        console.log('已離開房間');
    }
    
    async loadRoomList() {
        if (!this.serverConnected) return;
        
        try {
            // 使用當前頁面的地址來獲取房間列表
            const currentUrl = window.location;
            const apiUrl = `${currentUrl.protocol}//${currentUrl.host}/api/rooms`;
            const response = await fetch(apiUrl);
            const rooms = await response.json();
            
            if (rooms.length === 0) {
                this.roomList.innerHTML = '<p>目前沒有房間</p>';
            } else {
                const roomHtml = rooms.map(room => 
                    `<div class="room-item">
                        <span>${room.roomId}</span>
                        <span>玩家: ${room.players}/2</span>
                        <button onclick="game.joinRoom('${room.roomId}')" ${room.players >= 2 ? 'disabled' : ''}>
                            ${room.players >= 2 ? '已滿' : '加入'}
                        </button>
                    </div>`
                ).join('');
                this.roomList.innerHTML = roomHtml;
            }
        } catch (error) {
            this.roomList.innerHTML = '<p>載入房間列表失敗</p>';
            console.error('載入房間列表失敗:', error);
        }
    }
    
    createBoard() {
        this.gameBoard.innerHTML = '';
        const boardGrid = document.createElement('div');
        boardGrid.className = 'board-grid';
        
        for (let row = 0; row < 16; row++) {
            for (let col = 0; col < 16; col++) {
                const cell = document.createElement('div');
                cell.className = 'cell';
                
                if (row < 15 && col < 15) {
                    cell.dataset.row = row;
                    cell.dataset.col = col;
                    
                    // 如果該位置已有棋子，顯示棋子
                    if (this.board[row][col] !== null) {
                        const stone = document.createElement('div');
                        stone.className = `stone ${this.board[row][col] === 0 ? 'black' : 'white'}`;
                        cell.appendChild(stone);
                        cell.classList.add('occupied');
                    }
                } else {
                    cell.style.cursor = 'default';
                }
                
                boardGrid.appendChild(cell);
            }
        }
        
        this.gameBoard.appendChild(boardGrid);
        
        // 更新所有格子的游標狀態
        this.updateAllCellCursors();
        
        // 添加點擊事件
        this.gameBoard.addEventListener('click', (e) => {
            if (e.target.classList.contains('cell')) {
                this.handleCellClick(e.target);
            }
        });
    }
    
    handleCellClick(cell) {
        if (!this.isMyTurn || this.gameOver) return;
        
        const row = parseInt(cell.dataset.row);
        const col = parseInt(cell.dataset.col);
        
        if (row === undefined || col === undefined) return;
        if (this.board[row][col] !== null) return;
        
        // 發送移動到服務器
        this.socket.emit('makeMove', { row, col });
    }
    
    placeStone(row, col, color) {
        const cell = this.gameBoard.querySelector(`[data-row="${row}"][data-col="${col}"]`);
        if (!cell) return;
        
        // 清除現有的棋子
        const existingStone = cell.querySelector('.stone');
        if (existingStone) {
            existingStone.remove();
        }
        
        const stone = document.createElement('div');
        stone.className = `stone ${color} animate`;
        cell.appendChild(stone);
        cell.classList.add('occupied');
        
        // 立即更新該格子的游標狀態
        this.updateCellCursor(cell);
        
        setTimeout(() => {
            stone.classList.remove('animate');
        }, 300);
    }
    
    updateDisplay() {
        const playerText = this.currentPlayer === 0 ? '黑子' : '白子';
        this.currentPlayerIndicator.textContent = playerText;
        this.currentPlayerIndicator.className = `player-indicator ${this.currentPlayer === 0 ? 'black' : 'white'} active`;
        
        // 更新所有格子的游標狀態
        this.updateAllCellCursors();
    }
    
    // 更新單個格子的游標狀態
    updateCellCursor(cell) {
        if (this.gameOver) {
            cell.style.cursor = 'default';
            return;
        }
        
        const row = parseInt(cell.dataset.row);
        const col = parseInt(cell.dataset.col);
        
        // 檢查是否為有效的棋盤位置
        if (row === undefined || col === undefined || row >= 15 || col >= 15) {
            cell.style.cursor = 'default';
            return;
        }
        
        // 如果位置已被佔用，設置為禁止游標
        if (this.board[row][col] !== null) {
            cell.style.cursor = 'not-allowed';
        } else {
            // 如果遊戲未結束且位置為空，根據是否為我的回合設置游標
            if (this.isMyTurn) {
                cell.style.cursor = 'pointer';
            } else {
                cell.style.cursor = 'default';
            }
        }
    }
    
    // 更新所有格子的游標狀態
    updateAllCellCursors() {
        const cells = this.gameBoard.querySelectorAll('.cell[data-row][data-col]');
        cells.forEach(cell => {
            this.updateCellCursor(cell);
        });
    }
    
    updateConnectionStatus(status, text) {
        const statusIndicator = this.connectionStatus.querySelector('.status-indicator');
        statusIndicator.textContent = text;
        statusIndicator.className = `status-indicator ${status}`;
    }
    
    updateServerStatus(status) {
        this.serverStatus.textContent = status;
    }
}

// 當頁面加載完成後初始化遊戲
let game;
document.addEventListener('DOMContentLoaded', () => {
    game = new MultiplayerGomoku();
}); 