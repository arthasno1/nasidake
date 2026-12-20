import { createApp } from 'vue'

import App from './App.vue'
import router from './router'
import { initTheme } from './services/theme'
import './assets/main.css'
import './assets/theme.css'

initTheme()
createApp(App).use(router).mount('#app')
