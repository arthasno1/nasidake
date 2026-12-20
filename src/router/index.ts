import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'fund-premium-home',
      component: () => import('@/components/premium/PageView.vue'),
    },
  ],
})

export default router
