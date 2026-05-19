const express = require('express')
const path = require('node:path');
const {createServer} = require('node:http');
const { Server } = require("socket.io");
const app = express()
const port = process.env.PORT || 3001

const allowedOrigins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:3001',
    'http://127.0.0.1:3001',
    'https://whatsapp-7770f.web.app',
    'https://whatsapp-7770f.firebaseapp.com',
    'https://whatsapp-clone-lpig.onrender.com'm,
    ...(process.env.CLIENT_ORIGINS || '')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
];

function isAllowedOrigin(origin) {
    if (!origin) {
        return true;
    }

    if (allowedOrigins.includes(origin)) {
        return true;
    }

    try {
        return new URL(origin).hostname.endsWith('.onrender.com');
    } catch {
        return false;
    }
}

const server = createServer(app);

const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
        callback(null, isAllowedOrigin(origin));
    },
    methods: ['GET', 'POST'],
  },
});

app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (req, res) => {
    res.json({ ok: true });
});

app.get(/.*/, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});
var count = 0;

const chats = [
    { id: 'general', nombre: 'General' },
    { id: 'clase', nombre: 'Clase' },
    { id: 'amigos', nombre: 'Amigos' }
];

const mensajesPorChat = {
    general: [],
    clase: [],
    amigos: []
};

io.on('connection', (socket) => {
    count++;
    console.log('conectados: ' + count)
    console.log('a user connected');  
    io.emit("conectados",count);  
    socket.emit("chats", chats);

    socket.on("entrarChat", (chatId) => {
        if (!mensajesPorChat[chatId]) {
            return;
        }

        if (socket.data.chatId) {
            socket.leave(socket.data.chatId);
        }

        socket.data.chatId = chatId;
        socket.join(chatId);
        socket.emit("mensajesChat", mensajesPorChat[chatId]);
    });

    socket.on('disconnect', (socket) => {
        count--;
        io.emit("conectados",count);
        console.log('user disconnected');
    });

    socket.on("mensajeTexto", (datos)=>{
        const chatId = datos.chatId || socket.data.chatId || 'general';

        if (!mensajesPorChat[chatId]) {
            return;
        }

        const mensaje = {
            mensaje: datos.mensaje,
            nombre: datos.nombre,
            avatar: datos.avatar,
            archivoUrl: datos.archivoUrl,
            archivoNombre: datos.archivoNombre,
            archivoTipo: datos.archivoTipo,
            esImagen: datos.esImagen
        };

        mensajesPorChat[chatId].push(mensaje);
        console.log("he recibido esto: " + mensaje.mensaje);
        io.to(chatId).emit("mensaje", mensaje);
    })
    
});


server.listen(port, () => {
  console.log(`Example app listening on port ${port}`)
})
