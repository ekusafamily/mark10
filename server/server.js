const path = require("path")
const fs = require("fs")
const express = require("express")
const http = require("http")
const { Server } = require("socket.io")

const app = express()
const server = http.createServer(app)
const io = new Server(server)

const PORT = 3333
const DATA_FILE = path.join(__dirname, "users.json")

// Load users from file
let users = {}
if (fs.existsSync(DATA_FILE)) {
    try {
        users = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"))
    } catch (e) {
        console.error("Error reading users.json:", e)
    }
}

// Helper to save users
const saveUsers = () => {
    fs.writeFile(DATA_FILE, JSON.stringify(users, null, 2), (err) => {
        if (err) console.error("Error saving users.json:", err)
    })
}

app.use(express.static(path.join(__dirname, "../client")))

io.on("connection", (socket) => {
    const rawIp = socket.handshake.address
    // simplified IP handling
    const userIP = rawIp.replace(/^::ffff:/, "")

    // Identify user
    let username = users[userIP] || null

    // Notify the user of their status
    socket.emit("init-state", {
        ip: userIP,
        username: username
    })

    // Broadcast connection
    socket.broadcast.emit("usr-connect", {
        ip: userIP,
        username: username || userIP // fallback to IP for display if no name
    })

    socket.on("register-username", (newUsername) => {
        if (!newUsername || typeof newUsername !== 'string' || newUsername.trim() === "") return

        const cleanName = newUsername.trim().substring(0, 20) // Limit length
        users[userIP] = cleanName
        saveUsers()

        username = cleanName // update local scope

        // Notify everyone (including sender) of the update
        io.emit("username-updated", {
            ip: userIP,
            username: cleanName
        })
    })

    socket.on("msg", (msg) => {
        socket.broadcast.emit("msg-recieve", {
            ip: userIP,
            username: username || userIP, // Send name if available
            msg: msg
        })
    })

    socket.on("disconnect", () => {
        socket.broadcast.emit("usr-disconnect", {
            ip: userIP,
            username: username || userIP
        })
    })
})

server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`)
})