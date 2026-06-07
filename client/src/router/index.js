import { createRouter, createWebHistory } from "vue-router";
import { useUserStore } from "@/stores/user";
import ManagerLayout from "@/components/ManagerLayout.vue";
import InterviewerLayout from "@/components/InterviewerLayout.vue";

const routes = [
  {
    path: "/login",
    name: "Login",
    component: () => import("@/views/Login.vue"),
    meta: { requiresAuth: false },
  },
  {
    path: "/",
    redirect: "/dashboard",
  },
  {
    path: "/",
    component: ManagerLayout,
    meta: { requiresAuth: true, role: "manager" },
    children: [
      {
        path: "dashboard",
        name: "Dashboard",
        component: () => import("@/views/manager/Dashboard.vue"),
      },
      {
        path: "tasks",
        name: "Tasks",
        component: () => import("@/views/manager/Tasks.vue"),
      },
      {
        path: "matters",
        name: "Matters",
        component: () => import("@/views/manager/Matters.vue"),
      },
      {
        path: "rectifications",
        name: "Rectifications",
        component: () => import("@/views/manager/Rectifications.vue"),
      },
      {
        path: "cases",
        name: "Cases",
        component: () => import("@/views/manager/Cases.vue"),
      },
      {
        path: "statistics",
        name: "Statistics",
        component: () => import("@/views/manager/Statistics.vue"),
      },
      {
        path: "special-rectifications",
        name: "SpecialRectifications",
        component: () => import("@/views/manager/SpecialRectifications.vue"),
      },
    ],
  },
  {
    path: "/interviewer",
    component: InterviewerLayout,
    meta: { requiresAuth: true, role: "interviewer" },
    children: [
      {
        path: "",
        name: "Interviewer",
        component: () => import("@/views/interviewer/Index.vue"),
      },
    ],
  },
  {
    path: "/:pathMatch(.*)*",
    name: "NotFound",
    component: () => import("@/views/NotFound.vue"),
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach((to, from, next) => {
  const userStore = useUserStore();

  if (to.meta.requiresAuth) {
    if (!userStore.isLoggedIn) {
      next({ path: "/login", query: { redirect: to.fullPath } });
    } else if (to.meta.role && userStore.role !== to.meta.role) {
      if (userStore.isManager) {
        next("/dashboard");
      } else if (userStore.isInterviewer) {
        next("/interviewer");
      } else {
        next("/login");
      }
    } else {
      next();
    }
  } else {
    if (to.path === "/login" && userStore.isLoggedIn) {
      if (userStore.isManager) {
        next("/dashboard");
      } else if (userStore.isInterviewer) {
        next("/interviewer");
      } else {
        next();
      }
    } else {
      next();
    }
  }
});

export default router;
