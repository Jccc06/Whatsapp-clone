import './assets/main.css'
import { createRouter, createWebHistory } from 'vue-router';
import { initializeApp } from "firebase/app";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { createApp } from 'vue'
import App from './App.vue'
import Login from './Login.vue';
import Mensajes from './Mensajes.vue';

const firebaseConfig = {
  apiKey: "AIzaSyD0NdPdu6Fc8n5eE_5sx5uBmHmCDfRH_o8",
  authDomain: "whatsapp-7770f.firebaseapp.com",
  projectId: "whatsapp-7770f",
  storageBucket: "whatsapp-7770f.firebasestorage.app",
  messagingSenderId: "319250763588",
  appId: "1:319250763588:web:df5b4617e2423917e65111"
};


initializeApp(firebaseConfig);

const routes = [ 
  { path: '/',name: 'Inicio', component: Login },
  { path: '/iniciarSesion', component: Login },
  
  { 
    path: '/mensajes',
    name: 'was',
    component: Mensajes,
    meta: { requiresAuth: true } 
  }
]

export const router = createRouter({
    history: createWebHistory(),
    routes,
})

const app = createApp(App);

app.use(router)
app.mount('#app');

function esperarUsuario(auth) {
  return new Promise((resolve) => {
    const cancelar = onAuthStateChanged(auth, (user) => {
      cancelar();
      resolve(user);
    });
  });
}

router.beforeEach(async (to, from, next) => {
  const auth = getAuth();
  const user = auth.currentUser || await esperarUsuario(auth);

  if (to.meta.requiresAuth && !user) {
    next('/iniciarSesion'); 
  } else {
    next(); 
  }
});
