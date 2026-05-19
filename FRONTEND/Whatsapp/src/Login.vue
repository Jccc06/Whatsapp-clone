<script setup>
//import "../assets/main.css"
import { ref } from 'vue';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  browserSessionPersistence,
  setPersistence,
  updateProfile
} from "firebase/auth";
import { useRouter } from 'vue-router';
import { supabase } from './supabase';
const auth = getAuth();
const provider = new GoogleAuthProvider();
const avatares = [
  "/avatars/procesando.png",
  "/avatars/suspension.jpg"
]
const logueado = ref(false);
const nombreUsuario = ref("");
const imgUsuario = ref("");
const idUsuario = ref("");

const email = ref('');
const password = ref('');
const name = ref('');
const avatar = ref(avatares[0]);
const mensajeError = ref('');
var archivoAvatar = null;

const router = useRouter();

// DETECTAR SESIÓN
onAuthStateChanged(auth, (user) => {
  if (user) {
    logueado.value = true;
    nombreUsuario.value = user.displayName || user.email || "Usuario";
    imgUsuario.value = user.photoURL || "";
    idUsuario.value = user.uid; 
   
  } else {
    logueado.value = false;
    nombreUsuario.value = "";
    imgUsuario.value = "";
  }
});

// PERSISTENCIA
setPersistence(auth, browserSessionPersistence)
  .then(() => {
    return Promise.resolve();
  })
  .catch(() => {});

// REGISTRO
function adjuntarAvatar(e) {
  archivoAvatar = e.target.files[0] || null;
}

async function subirAvatar() {
  if (!archivoAvatar) {
    return avatar.value;
  }

  const nombre = 'avatares/' + Date.now() + '-' + archivoAvatar.name;
  const { error } = await supabase.storage.from('ArchivosAdjuntos').upload(nombre, archivoAvatar);

  if (error) {
    return avatar.value;
  }

  const { data } = supabase.storage.from('ArchivosAdjuntos').getPublicUrl(nombre);
  return data.publicUrl;
}

async function registro() {
  mensajeError.value = '';
  const avatarFinal = await subirAvatar();

  createUserWithEmailAndPassword(auth, email.value, password.value)
    .then((credencial) => {
      return updateProfile(credencial.user, {
        displayName: name.value,
        photoURL: avatarFinal
      });
    })
    .then(() => {
      nombreUsuario.value = name.value;
      imgUsuario.value = avatarFinal;
      router.push({ name: 'was' });
    })
    .catch((error) => {
      mensajeError.value = obtenerMensajeError(error);
    });
}

// LOGIN EMAIL
async function iniciaSesionEmailPassword() {
  mensajeError.value = '';
  const avatarFinal = await subirAvatar();

  signInWithEmailAndPassword(auth, email.value, password.value)
    .then((credencial) => {
      if (archivoAvatar) {
        return updateProfile(credencial.user, {
          photoURL: avatarFinal
        });
      }
    })
    .then(() => {
      router.push({ name: 'was' });
    })
    .catch((error) => {
      mensajeError.value = obtenerMensajeError(error);
    });
}

// LOGIN GOOGLE
function iniciaSesion() {
  mensajeError.value = '';
  signInWithPopup(auth, provider)
    .then(() => {
      router.push({ name: 'was' });
    })
    .catch((error) => {
      mensajeError.value = obtenerMensajeError(error);
    });
}

function obtenerMensajeError(error) {
  if (error.code === 'auth/unauthorized-domain') {
    return 'Este dominio no esta autorizado en Firebase Auth. Anade el dominio de Render en Firebase Console > Authentication > Settings > Authorized domains.';
  }

  if (error.code === 'auth/popup-closed-by-user') {
    return 'La ventana de Google se cerro antes de terminar el inicio de sesion.';
  }

  if (error.code === 'auth/popup-blocked') {
    return 'El navegador bloqueo la ventana de Google. Permite popups para este sitio.';
  }

  if (error.code === 'auth/invalid-credential') {
    return 'Email o contrasena incorrectos.';
  }

  return error.message || 'No se pudo iniciar sesion.';
}
</script>

<template>
  <div class="app">
    
    <!-- USUARIO LOGUEADO -->
    <div v-if="logueado" class="usuario">
      <img v-if="imgUsuario" :src="imgUsuario" class="avatar" />
      <h2>Bienvenid@ {{ nombreUsuario }}</h2>

      <button class="btn" @click="$router.push({ name: 'was' })">
        Ir a mis chats
      </button>
    </div>

    <!-- LOGIN / REGISTRO -->
    <div v-else class="landing">
      <h2>Accede a tus chats</h2>

      <p v-if="mensajeError" class="error-login">
        {{ mensajeError }}
      </p>

      <form @submit.prevent="registro" class="formulario">
          
        <label>Nombre</label>
        <input 
          type="text" 
          v-model="name" 
          placeholder="Introduce tu nombre"
          class="input-texto"
        />


        <label>Email</label>
        <input 
          type="email" 
          v-model="email" 
          placeholder="Introduce tu email"
          class="input-texto"
        />

        <label>Contraseña</label>
        <input 
          type="password" 
          v-model="password" 
          placeholder="Introduce tu contraseña"
          class="input-texto"
        />

        <label>Avatar</label>
        <div class="avatar-list">
          <button
            v-for="avatarOption in avatares"
            :key="avatarOption"
            type="button"
            class="avatar-option"
            :class="{ selected: avatar === avatarOption }"
            @click="avatar = avatarOption"
          >
            <img :src="avatarOption" alt="Avatar" />
          </button>
        </div>

        <label>O sube tu propio avatar</label>
        <input type="file" accept="image/*" @change="adjuntarAvatar">

        <button type="submit" class="btn">
          Crear cuenta
        </button>

        <p>¿Ya tienes cuenta?</p>

        <button 
          type="button" 
          @click="iniciaSesionEmailPassword" 
          class="btn"
        >
          Iniciar sesión
        </button>

      </form>

      <div class="social">
        <p>O continúa con:</p>

        <button @click="iniciaSesion" class="btn btn-google">
          Google
        </button>
      </div>
    </div>

  </div>
</template>
