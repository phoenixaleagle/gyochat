require('dotenv').config();
const express = require('express');
const http = require('http');
const mongoose = require('mongoose');
const { Server } = require('socket.io');
const path = require('path');
const User = require('./models/User');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
mongoose.connect(process.env.MONGO_URL)
    .then(() => console.log("Connected to MongoDB"))
    .catch(err => console.error(err));

// API Routes
app.post('/api/signup', async (req, res) => {
    try {
        const { username, password, phone } = req.body;
        const user = new User({ username, password, phone });
        await user.save();
        res.status(201).json({ success: true, username: user.username });
    } catch (err) { res.status(400).json({ success: false }); }
});

app.post('/api/login', async (req, res) => {
    const { username, password } = req.body;
    const user = await User.findOne({ username, password });
    if (user) res.json({ success: true, username: user.username });
    else res.status(401).json({ success: false });
});

// Socket.io
let onlineUsers = 0;
io.on('connection', (socket) => {
    onlineUsers++;
    updateCounts();

    socket.on('chat message', (data) => {
        io.emit('chat message', data);
    });

    socket.on('disconnect', () => {
        onlineUsers--;
        updateCounts();
    });

    async function updateCounts() {
        const regCount = await User.countDocuments();
        io.emit('update counts', { online: onlineUsers, registered: regCount });
    }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server: ${PORT}`));
