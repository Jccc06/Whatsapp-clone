const express = require('express')
const {createServer} = require('node:http');
const { Server } = require("socket.io");
const app = express()
const port = 3001

const server = createServer(app);

const io = new Server(server, {
  cors: {
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    methods: ['GET', 'POST'],
  },
});

app.use(express.static('public'));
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
