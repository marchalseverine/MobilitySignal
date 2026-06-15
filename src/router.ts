import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('./views/AppShell.vue'),
    children: [
      {
        path: '',
        redirect: '/signal',
      },
      {
        path: 'signal/:panel?',
        name: 'signal',
        component: () => import('./views/MobilitySignalView.vue'),
        props: true,
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

export default router
