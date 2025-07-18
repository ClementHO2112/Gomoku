const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');
const os = require('os');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// 獲取本機 IP 地址
function getLocalIPAddress() {
    const interfaces = os.networkInterfaces();
    const addresses = [];
    
    for (const name of Object.keys(interfaces)) {
        for (const interface of interfaces[name]) {
            // 跳過內部地址和非 IPv4 地址
            if (interface.family === 'IPv4' && !interface.internal) {
                addresses.push(interface.address);
            }
        }
    }
    
    // 優先返回非 127.0.0.1 的地址
    const externalIP = addresses.find(addr => addr !== '127.0.0.1');
    return externalIP || addresses[0] || 'localhost';
}

// 獲取所有可用的 IP 地址
function getAllIPAddresses() {
    const interfaces = os.networkInterfaces();
    const addresses = [];
    
    for (const name of Object.keys(interfaces)) {
        for (const interface of interfaces[name]) {
            if (interface.family === 'IPv4' && !interface.internal) {
                addresses.push({
                    name: name,
                    address: interface.address,
                    family: interface.family
                });
            }
        }
    }
    
    return addresses;
}

// 中間件
app.use(cors());
app.use(express.static(path.join(__dirname)));

// 遊戲狀態管理
const games = new Map();
const players = new Map();

// 遊戲房間類
class GameRoom {
    constructor(roomId) {
        this.roomId = roomId;
        this.players = [];
        this.board = Array(15).fill().map(() => Array(15).fill(null));
        this.currentPlayer = 0; // 0: 黑子, 1: 白子
        this.gameOver = false;
        this.winner = null;
        this.boardSize = 15;
    }

    addPlayer(socket) {
        if (this.players.length < 2) {
            this.players.push(socket);
            socket.join(this.roomId);
            socket.emit('playerJoined', {
                playerId: this.players.length - 1,
                color: this.players.length === 1 ? 'black' : 'white'
            });
            
            // 通知房間內所有玩家
            io.to(this.roomId).emit('gameUpdate', {
                players: this.players.length,
                currentPlayer: this.currentPlayer,
                board: this.board,
                gameOver: this.gameOver
            });

            return true;
        }
        return false;
    }

    removePlayer(socket) {
        const index = this.players.indexOf(socket);
        if (index > -1) {
            this.players.splice(index, 1);
            socket.leave(this.roomId);
            
            if (this.players.length === 0) {
                games.delete(this.roomId);
            } else {
                // 通知剩餘玩家
                io.to(this.roomId).emit('playerLeft', {
                    message: '對手已離開遊戲'
                });
            }
        }
    }

    makeMove(socket, row, col) {
        if (this.gameOver) return false;
        
        const playerIndex = this.players.indexOf(socket);
        if (playerIndex !== this.currentPlayer) return false;
        
        if (row < 0 || row >= this.boardSize || col < 0 || col >= this.boardSize) return false;
        if (this.board[row][col] !== null) return false;

        // 檢查雙活三規則（僅對黑子適用）
        if (this.currentPlayer === 0 && this.wouldCreateDoubleLiveThree(row, col)) {
            // 通知玩家移動無效
            socket.emit('invalidMove', { message: '黑子不能形成雙活三！' });
            return false;
        }

        // 放置棋子
        this.board[row][col] = this.currentPlayer;

        // 檢查是否獲勝
        if (this.checkWin(row, col)) {
            this.gameOver = true;
            this.winner = this.currentPlayer;
        } else if (this.checkDraw()) {
            this.gameOver = true;
            this.winner = 'draw';
        } else {
            // 切換玩家
            this.currentPlayer = 1 - this.currentPlayer;
        }

        // 通知所有玩家
        io.to(this.roomId).emit('moveMade', {
            row: row,
            col: col,
            player: playerIndex, // 剛下棋的玩家
            board: this.board,
            currentPlayer: this.currentPlayer,
            gameOver: this.gameOver,
            winner: this.winner
        });

        return true;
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

    resetGame() {
        this.board = Array(15).fill().map(() => Array(15).fill(null));
        this.currentPlayer = 0;
        this.gameOver = false;
        this.winner = null;
        
        io.to(this.roomId).emit('gameReset', {
            board: this.board,
            currentPlayer: this.currentPlayer,
            gameOver: this.gameOver
        });
    }
}

// Socket.IO 連接處理
io.on('connection', (socket) => {
    console.log('玩家連接:', socket.id);
    
    // 加入房間
    socket.on('joinRoom', (roomId) => {
        let game = games.get(roomId);
        
        if (!game) {
            game = new GameRoom(roomId);
            games.set(roomId, game);
        }
        
        if (game.addPlayer(socket)) {
            players.set(socket.id, { roomId, socket });
            console.log(`玩家 ${socket.id} 加入房間 ${roomId}`);
        } else {
            socket.emit('roomFull', { message: '房間已滿' });
        }
    });

    // 下棋
    socket.on('makeMove', (data) => {
        const playerInfo = players.get(socket.id);
        if (!playerInfo) return;
        
        const game = games.get(playerInfo.roomId);
        if (!game) return;
        
        game.makeMove(socket, data.row, data.col);
    });

    // 重新開始遊戲
    socket.on('resetGame', () => {
        const playerInfo = players.get(socket.id);
        if (!playerInfo) return;
        
        const game = games.get(playerInfo.roomId);
        if (!game) return;
        
        game.resetGame();
    });

    // 離開房間
    socket.on('leaveRoom', () => {
        console.log('玩家主動離開房間:', socket.id);
        
        const playerInfo = players.get(socket.id);
        if (playerInfo) {
            const game = games.get(playerInfo.roomId);
            if (game) {
                game.removePlayer(socket);
            }
            players.delete(socket.id);
        }
    });

    // 斷開連接
    socket.on('disconnect', () => {
        console.log('玩家斷開連接:', socket.id);
        
        const playerInfo = players.get(socket.id);
        if (playerInfo) {
            const game = games.get(playerInfo.roomId);
            if (game) {
                game.removePlayer(socket);
            }
            players.delete(socket.id);
        }
    });
});

// API 路由
app.get('/api/rooms', (req, res) => {
    const roomList = Array.from(games.keys()).map(roomId => ({
        roomId,
        players: games.get(roomId).players.length
    }));
    res.json(roomList);
});

app.get('/api/room/:roomId', (req, res) => {
    const game = games.get(req.params.roomId);
    if (game) {
        res.json({
            roomId: game.roomId,
            players: game.players.length,
            gameOver: game.gameOver,
            winner: game.winner
        });
    } else {
        res.status(404).json({ error: '房間不存在' });
    }
});

// 獲取服務器信息
app.get('/api/server-info', (req, res) => {
    const localIP = getLocalIPAddress();
    const allIPs = getAllIPAddresses();
    res.json({
        localIP: localIP,
        allIPs: allIPs,
        port: process.env.PORT || 3000,
        serverTime: new Date().toISOString(),
        connectionUrls: allIPs.map(ip => `http://${ip.address}:${process.env.PORT || 3000}`)
    });
});

// 首頁路由
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// 啟動服務器
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0'; // 監聽所有網絡接口

server.listen(PORT, HOST, () => {
    const localIP = getLocalIPAddress();
    console.log(`五子棋服務器運行在端口 ${PORT}`);
    console.log(`本地訪問: http://localhost:${PORT}`);
    console.log(`網路訪問: http://${localIP}:${PORT}`);
    console.log(`其他玩家可以通過 http://${localIP}:${PORT} 連接到您的遊戲`);
}); 