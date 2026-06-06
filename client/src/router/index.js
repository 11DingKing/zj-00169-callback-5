import { createRouter, createWebHistory } from 'vue-router'
import { useUserStore } from '@/stores/user'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/Login.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/',
    redirect: '/dashboard'
  },
  {
    path: '/dashboard',
    name: 'Dashboard',
    component: () => import('@/views/manager/Dashboard.vue'),
    meta: { requiresAuth: true, role: 'manager' }
  },
  {
    path: '/tasks',
    name: 'Tasks',
    component: () => import('@/views/manager/Tasks.vue'),
    meta: { requiresAuth: true, role: 'manager' }
  },
  {
    path: '/matters',
    name: 'Matters',
    component: () => import('@/views/manager/Matters.vue'),
    meta: { requiresAuth: true, role: 'manager' }
  },
  {
    path: '/rectifications',
    name: 'Rectifications',
    component: () => import('@/views/manager/Rectifications.vue'),
    meta: { requiresAuth: true, role: 'manager' }
  },
  {
    path: '/cases',
    name: 'Cases',
    component: () => import('@/views/manager/Cases.vue'),
    meta: { requiresAuth: true, role: 'manager' }
  },
  {
    path: '/statistics',
    name: 'Statistics',
    component: () => import('@/views/manager/Statistics.vue'),
    meta: { requiresAuth: true, role: 'manager' }
  },
  {
    path: '/interviewer',
    name: 'Interviewer',
    component: () => import('@/views/interviewer/Index.vue'),
    meta: { requiresAuth: true, role: 'interviewer' }
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/views/NotFound.vue')
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to, from, next) => {
  const userStore = useUserStore()
  
  if (to.meta.requiresAuth) {
    if (!userStore.isLoggedIn) {
      next({ path: '/login', query: { redirect: to.fullPath } })
    } else if (to.meta.role && userStore.role !== to.meta.role) {
      if (userStore.isManager) {
        next('/dashboard')
      } else if (userStore.isInterviewer) {
        next('/interviewer')
      } else {
        next('/login')
      }
    } else {
      next()
    }
  } else {
    if (to.path === '/login' && userStore.isLoggedIn) {
      if (userStore.isManager) {
        next('/dashboard')
      } else if (userStore.isInterviewer) {
        next('/interviewer')
      } else {
        next()
      }
    } else {
      next()
    }
  }
})

export default router
