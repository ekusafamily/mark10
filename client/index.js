const socket = io()

let currentUserIP = null
let currentUsername = null

// DOM Elements
const messagesContainer = document.getElementById("messages")
const msgInput = document.getElementById("msg")
const sendBtn = document.getElementById("send")
const modal = document.getElementById("username-modal")
const usernameInput = document.getElementById("username-input")
const saveUsernameBtn = document.getElementById("save-username-btn")
const currentUsernameDisplay = document.getElementById("current-username")
const changeUsernameBtn = document.getElementById("change-username-btn")

// --- Socket Events ---

socket.on("connect", () => {
    // Initial connection handled by init-state
})

socket.on("init-state", (data) => {
    currentUserIP = data.ip
    currentUsername = data.username

    if (currentUsername) {
        updateAppForUser(currentUsername)
    } else {
        showModal()
    }
})

socket.on("msg-recieve", (data) => {
    appendMessage({
        text: data.msg,
        type: 'received',
        sender: data.username
    })
})

socket.on("usr-connect", (data) => {
    appendSystemMessage(`${data.username || data.ip} joined the chat`)
})

socket.on("usr-disconnect", (data) => {
    appendSystemMessage(`${data.username || data.ip} left the chat`)
})

socket.on("username-updated", (data) => {
    if (data.ip === currentUserIP) {
        // It's me
        currentUsername = data.username
        updateAppForUser(data.username)
        // Update all my past messages? (Optional, skipping for simplicity)
    } else {
        appendSystemMessage(`${data.ip} is now known as ${data.username}`)
    }
})

// --- UI Logic ---

function showModal() {
    modal.classList.add("active")
    usernameInput.focus()
}

function hideModal() {
    modal.classList.remove("active")
}

function updateAppForUser(username) {
    currentUsernameDisplay.textContent = username
    hideModal()
    msgInput.focus()
}

function registerUsername() {
    const name = usernameInput.value.trim()
    if (name) {
        socket.emit("register-username", name)
        // Optimistically update UI or wait for ack (we wait for username-updated event or rely on simple flow)
        // For simplicity, we hide modal immediately, but real confirmation comes via socket event
        hideModal()
    }
}

// --- Message Handling ---

function send() {
    const msg = msgInput.value.trim()
    if (msg !== "") {
        socket.emit("msg", encodeHTML(msg))
        appendMessage({
            text: encodeHTML(msg),
            type: 'sent',
            sender: 'You'
        })
        msgInput.value = ""
    }
}

function appendMessage({ text, type, sender }) {
    const wrapper = document.createElement("div")
    wrapper.classList.add("msg-wrapper", type)

    const senderName = document.createElement("div")
    senderName.classList.add("sender-name")
    senderName.textContent = sender

    const bubble = document.createElement("div")
    bubble.classList.add("msg-bubble")
    bubble.innerHTML = text // Already encoded if from self, rely on server/others to be safe or encode here? 
    // Correction: We should allow HTML entities if encoded, but let's re-encode everything for display safety if raw.
    // The previous app encoded on send. Let's stick to safe textContent or innerHTML if we trust the source to be encoded.
    // Better practice: textContent for the message body to avoid XSS unless we strictly control it.
    // But we used encodeHTML helper. Let's use innerHTML but be careful. 
    // Actually, `socket.on("msg-recieve")` gets raw or encoded? 
    // Old app: `socket.emit("msg", encodeHTML(msg))` -> server broadcasts -> client receives encoded.
    // So we can use innerHTML.

    wrapper.appendChild(senderName)
    wrapper.appendChild(bubble)
    messagesContainer.appendChild(wrapper)

    scrollToBottom()
}

function appendSystemMessage(text) {
    const div = document.createElement("div")
    div.classList.add("system-msg")
    div.textContent = text
    messagesContainer.appendChild(div)
    scrollToBottom()
}

function scrollToBottom() {
    messagesContainer.scrollTop = messagesContainer.scrollHeight
}

function encodeHTML(str) {
    return str.replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// --- Event Listeners ---

saveUsernameBtn.addEventListener("click", registerUsername)

usernameInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") registerUsername()
})

sendBtn.addEventListener("click", send)

msgInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") send()
})

changeUsernameBtn.addEventListener("click", () => {
    usernameInput.value = currentUsername || ""
    showModal()
})