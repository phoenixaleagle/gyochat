require('dotenv').config();
const express = require('express');
const http = require('http');
const mongoose = require('mongoose');
const { Server } = require('socket.io');
const path = require('path');
const User = require('./models/User'); // models folder ထဲက User.js ကို ခေါ်သုံးခြင်း

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// MongoDB Connection
mongoose.connect(process.env.MONGO_URL)
    .then(() => console.log("✅ Connected to MongoDB"))
    .catch(err => console.error("❌ MongoDB Connection Error:", err));

// --- API Routes ---

// Signup Route
app.post('/api/signup', async (req, res) => {
    try {
        const { username, password, phone } = req.body;
        const newUser = new User({ username, password, phone });
        await newUser.save();
        res.status(201).json({ success: true, username: newUser.username });
    } catch (err) {
        console.error(err);
        res.status(400).json({ success: false, message: "User registration failed" });
    }
});

// Login Route
app.post('/api/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        const user = await User.findOne({ username, password });
        if (user) {
            res.json({ success: true, username: user.username });
        } else {
            res.status(401).json({ success: false, message: "Invalid username or password" });
        }
    } catch (err) {
        res.status(500).json({ success: false, message: "Server error" });
    }
});

// --- Socket.io Real-time Logic ---
let onlineUsers = 0;

io.on('connection', (socket) => {
    onlineUsers++;
    console.log('A user connected. Total online:', onlineUsers);
    
    // User အသစ်ဝင်လာတိုင်း Count အသစ်ကို အားလုံးဆီ ပို့ပေးမယ်
    updateCounts();

    // Chat Message လက်ခံခြင်း
    socket.on('chat message', (data) => {
        // data မှာ { user: "name", text: "hello" } ပါလာမယ်
        io.emit('chat message', data); // အားလုံးဆီ ပြန်ပို့ပေးခြင်း
    });

    // User ထွက်သွားခြင်း
    socket.on('disconnect', () => {
        onlineUsers--;
        console.log('User disconnected. Total online:', onlineUsers);
        updateCounts();
    });

    // Online နဲ့ Register အရေအတွက်ကို Client ဆီ ပို့ပေးတဲ့ Function
    async function updateCounts() {
        try {
            const registeredCount = await User.countDocuments();
            io.emit('update counts', { 
                online: onlineUsers, 
                registered: registeredCount 
            });
        } catch (err) {
            console.error("Count Update Error:", err);
        }
    }
});

// Server Start
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`🚀 Server is running on http://localhost:${PORT}`);
});
