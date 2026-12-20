import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'fund-premium-home',
      component: () => import('@/components/sites/ecnsfh4dp7uk-doubao-link-bd554d21/app-app-17m1406t1k3-dfddd029/PageView.vue'),
    },
  ],
})

export default router
