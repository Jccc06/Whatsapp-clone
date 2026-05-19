<script setup>
import { onMounted, onUnmounted, ref } from 'vue';
import { io } from 'socket.io-client';
import { signOut, getAuth, onAuthStateChanged } from "firebase/auth";
import { useRouter } from 'vue-router';
import { supabase } from './supabase';

const router = useRouter();
// Si existe la variable de entorno la usa, si no, asume que estás en desarrollo local
const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';
const socket = io(socketUrl);
const auth = getAuth();

const texto = ref('');
const mensajes = ref([]);
const chats = ref([]);
const chatActivo = ref('general');
const conectados = ref(0);
const nombreUsuario = ref('');
const imgUsuario = ref('');
const logueado = ref(false);
const archivo = ref(null);
const archivoInput = ref(null);
const socketEstado = ref('Conectando');
const socketError = ref('');

let cancelarEscuchaAuth = null;

// AUTH
function escucharUsuario(user) {
  if (user) {
    logueado.value = true;
    nombreUsuario.value = user.displayName || user.email || "Usuario";
    imgUsuario.value = user.photoURL || "";
  } else {
    logueado.value = false;
    nombreUsuario.value = "";
    imgUsuario.value = "";
    mensajes.value = [];
  }
}

function cerrarSesion() {
  signOut(auth).then(() => {
    router.push({ name: 'Inicio' });
  });
}

function adjuntarArchivo(e) {
  archivo.value = e.target.files[0] || null;
}

async function subirArchivo() {
  if (!archivo.value) {
    return null;
  }

  const nombre = 'chat/' + Date.now() + '-' + archivo.value.name;
  const { error } = await supabase.storage.from('ArchivosAdjuntos').upload(nombre, archivo.value);

  if (error) {
    return null;
  }

  const { data } = supabase.storage.from('ArchivosAdjuntos').getPublicUrl(nombre);

  return {
    url: data.publicUrl,
    nombre: archivo.value.name,
    tipo: archivo.value.type,
    esImagen: archivo.value.type.startsWith('image/')
  };
}

//RECIBE MENSAJE

function recibirMensaje(datos) {
  if (typeof datos === 'string') {
    mensajes.value.push({
      mensaje: datos,
      nombre: 'Usuario',
      avatar: ''
    });
    return;
  }

  mensajes.value.push({
    mensaje: datos.mensaje,
    nombre: datos.nombre || 'Usuario',
    avatar: datos.avatar || '',
    archivoUrl: datos.archivoUrl || '',
    archivoNombre: datos.archivoNombre || '',
    archivoTipo: datos.archivoTipo || '',
    esImagen: datos.esImagen || false
  });
}

function recibirChats(listaChats) {
  chats.value = listaChats;
  entrarChat(chatActivo.value);
}

function recibirMensajesChat(listaMensajes) {
  mensajes.value = listaMensajes;
}

function entrarChat(chatId) {
  chatActivo.value = chatId;
  mensajes.value = [];
  socket.emit('entrarChat', chatId);
}

function actualizarConectados(total) {
  conectados.value = total;
}

function actualizarSocketConectado() {
  socketEstado.value = 'Conectado';
  socketError.value = '';
  socket.emit('entrarChat', chatActivo.value);
}

function actualizarSocketDesconectado() {
  socketEstado.value = 'Desconectado';
}

function mostrarErrorSocket(error) {
  socketEstado.value = 'Error de conexion';
  socketError.value = error.message || 'No se pudo conectar con el backend.';
}

async function enviar() {
  const mensaje = texto.value.trim();
  const user = auth.currentUser;

  if ((!mensaje && !archivo.value) || !user) {
    return;
  }

  const datosArchivo = await subirArchivo();

  if (archivo.value && !datosArchivo) {
    return;
  }

  socket.emit('mensajeTexto', {
    chatId: chatActivo.value,
    mensaje,
    nombre: user.displayName || user.email || "Usuario",
    avatar: user.photoURL || "",
    archivoUrl: datosArchivo ? datosArchivo.url : "",
    archivoNombre: datosArchivo ? datosArchivo.nombre : "",
    archivoTipo: datosArchivo ? datosArchivo.tipo : "",
    esImagen: datosArchivo ? datosArchivo.esImagen : false
  });

  texto.value = '';
  archivo.value = null;

  if (archivoInput.value) {
    archivoInput.value.value = '';
  }
}

onMounted(() => {
  cancelarEscuchaAuth = onAuthStateChanged(auth, escucharUsuario);
  socket.on('chats', recibirChats);
  socket.on('mensajesChat', recibirMensajesChat);
  socket.on('mensaje', recibirMensaje);
  socket.on('conectados', actualizarConectados);
  socket.on('connect', actualizarSocketConectado);
  socket.on('disconnect', actualizarSocketDesconectado);
  socket.on('connect_error', mostrarErrorSocket);
});

onUnmounted(() => {
  if (cancelarEscuchaAuth) {
    cancelarEscuchaAuth();
  }

  socket.off('chats', recibirChats);
  socket.off('mensajesChat', recibirMensajesChat);
  socket.off('mensaje', recibirMensaje);
  socket.off('conectados', actualizarConectados);
  socket.off('connect', actualizarSocketConectado);
  socket.off('disconnect', actualizarSocketDesconectado);
  socket.off('connect_error', mostrarErrorSocket);
});
</script>

<template>
  <section class="mensajes">
    <aside class="mensajes__sidebar">
      <div class="mensajes__usuario">
        <img v-if="imgUsuario" :src="imgUsuario" alt="Avatar" class="mensajes__avatar">
        <div>
          <h1>Chats</h1>
          <p v-if="nombreUsuario">{{ nombreUsuario }}</p>
        </div>
      </div>

      <button
        v-for="chat in chats"
        :key="chat.id"
        class="chat"
        :class="{ 'chat--activo': chat.id === chatActivo }"
        @click="entrarChat(chat.id)"
      >
        {{ chat.nombre }}
      </button>

      <button class="mensajes__cerrar" @click="cerrarSesion">
        Cerrar Sesion
      </button>
    </aside>

    <main class="mensajes__contenido">
      <header class="mensajes__header">
        <h2>{{ chats.find((chat) => chat.id === chatActivo)?.nombre || 'Chat' }}</h2>
        <span>{{ conectados }} conectados · {{ socketEstado }}</span>
      </header>

      <div class="mensajes__lista">
        <p v-if="socketError" class="mensajes__error">
          Backend: {{ socketError }}
        </p>

        <p v-if="mensajes.length === 0" class="mensajes__vacio">
          Todavia no hay mensajes.
        </p>

        <article v-for="(mensaje, index) in mensajes" :key="index" class="mensaje">
          <img v-if="mensaje.avatar" :src="mensaje.avatar" alt="Avatar" class="mensaje__avatar">
          <div>
            <strong>{{ mensaje.nombre }}</strong>
            <p v-if="mensaje.mensaje">{{ mensaje.mensaje }}</p>

            <div v-if="mensaje.archivoUrl" class="mensaje__archivo">
              <img
                v-if="mensaje.esImagen"
                :src="mensaje.archivoUrl"
                alt="Imagen compartida"
                class="mensaje__imagen"
              >
              <p>{{ mensaje.archivoNombre || 'Archivo adjunto' }}</p>
              <a
                :href="mensaje.archivoUrl + '?download'"
                download
              >
                Descargar
              </a>
            </div>
          </div>
        </article>
      </div>

      <form class="mensajes__form" @submit.prevent="enviar">
        <input
          v-model="texto"
          type="text"
          placeholder="Escribe un mensaje"
        >
        <input ref="archivoInput" type="file" @change="adjuntarArchivo">
        <button type="submit">Enviar</button>
      </form>
    </main>
  </section>
</template>

<style>
.mensajes {
  display: grid;
  grid-template-columns: 260px 1fr;
  min-height: calc(100vh - 56px);
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.72);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.82);
  box-shadow: 0 24px 70px rgba(22, 39, 53, 0.16);
}

.mensajes__sidebar {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 18px;
  border-right: 1px solid #d7e0e8;
  background: #17202b;
  color: #fff;
}

.mensajes__contenido {
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: #f7fafc;
}

.mensajes__header {
  align-items: center;
  min-height: 74px;
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 22px;
  border-bottom: 1px solid #d7e0e8;
  background: #fff;
}

.mensajes__header h2 {
  margin: 0;
  color: #14202b;
  font-size: 1.35rem;
  font-weight: 900;
}

.mensajes__header span {
  color: #128553;
  font-size: 0.9rem;
  font-weight: 900;
}

.mensajes__usuario {
  align-items: center;
  display: flex;
  gap: 12px;
  margin-bottom: 12px;
}

.mensajes__avatar {
  border: 2px solid rgba(32, 199, 122, 0.7);
  border-radius: 50%;
  height: 48px;
  object-fit: cover;
  width: 48px;
}

.mensajes__usuario h1,
.mensajes__usuario p {
  margin: 0;
}

.mensajes__usuario h1 {
  color: #fff;
  font-size: 1.45rem;
  font-weight: 900;
  line-height: 1.1;
}

.mensajes__usuario p {
  color: #b6c4d1;
  overflow-wrap: anywhere;
}

.chat {
  min-height: 46px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.06);
  color: #dce8ef;
  cursor: pointer;
  padding: 0 14px;
  text-align: left;
  font-weight: 800;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.chat:hover {
  border-color: rgba(32, 199, 122, 0.45);
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.chat--activo {
  border-color: rgba(32, 199, 122, 0.85);
  background: #20c77a;
  color: #052315;
}

.mensajes__lista {
  flex: 1;
  overflow-y: auto;
  padding: 18px 22px;
}

.mensajes__vacio {
  margin-top: 28px;
  color: #64748b;
  text-align: center;
  font-weight: 800;
}

.mensajes__error {
  margin: 0 0 14px;
  padding: 12px 14px;
  border: 1px solid rgba(223, 77, 93, 0.36);
  border-radius: 8px;
  background: rgba(223, 77, 93, 0.1);
  color: #9d2635;
  font-weight: 800;
}

.mensajes__form {
  display: grid;
  grid-template-columns: minmax(120px, 1fr) minmax(170px, 250px) auto;
  gap: 10px;
  padding: 16px;
  border-top: 1px solid #d7e0e8;
  background: #fff;
}

.mensajes__form input {
  min-width: 0;
}

.mensajes__cerrar {
  margin-top: auto;
  background: #df4d5d;
  color: #fff;
}

.mensaje {
  align-items: flex-start;
  display: flex;
  gap: 12px;
  margin: 0 0 14px;
}

.mensaje > div {
  max-width: min(620px, 100%);
  padding: 12px 14px;
  border: 1px solid #d7e0e8;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 8px 24px rgba(22, 39, 53, 0.06);
}

.mensaje__avatar {
  flex: 0 0 38px;
  border-radius: 50%;
  height: 38px;
  object-fit: cover;
  width: 38px;
  background: #dce8ef;
}

.mensaje strong {
  color: #2f7dd1;
  font-size: 0.9rem;
  font-weight: 900;
}

.mensaje p {
  margin: 4px 0 0;
  color: #14202b;
  overflow-wrap: anywhere;
}

.mensaje__archivo {
  display: grid;
  gap: 8px;
  margin-top: 10px;
}

.mensaje__imagen {
  display: block;
  width: min(320px, 100%);
  max-height: 260px;
  border-radius: 6px;
  object-fit: cover;
}

.mensaje__archivo button {
  justify-self: start;
  min-height: 34px;
  background: #2f7dd1;
  color: #fff;
}

@media (max-width: 700px) {
  .mensajes {
    grid-template-columns: 1fr;
    min-height: calc(100vh - 20px);
  }

  .mensajes__sidebar {
    border-right: 0;
    border-bottom: 1px solid #d7e0e8;
  }

  .mensajes__form {
    grid-template-columns: 1fr;
  }

  .mensaje > div {
    max-width: calc(100vw - 92px);
  }
}

</style>
