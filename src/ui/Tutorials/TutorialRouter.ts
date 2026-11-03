//Note: This Router file is also in the OAuth callback route (/oauth/callback)

import OAuthCallback from "@/auth/components/OAuthCallback.vue";
import { i18n } from "@/localisation";
import axios, { AxiosResponse } from "axios";
import { ref } from "vue";
import { createRouter, createWebHistory } from "vue-router";
import Tutorial404 from "./Tutorial404.vue";
import TutorialMenu from "./TutorialMenu.vue";
import TutorialNotFound from "./TutorialNotFound.vue";
import TutorialPage from "./TutorialPage.vue";
import { loadCleanItems } from "./searchUtils";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export const docsRef = ref([]);

/**
 * Gets the documentation for the selected language and library from the API
 * @param language_code
 * @param library_id
 * @returns Promise<AxiosResponse<any> | undefined>
 */
export const getDocs = async (
  language_code: string,
): Promise<AxiosResponse<any> | undefined | null> => {
  try {
    let langs = await axios.get(`${BASE_URL}/getlanguages`, {
      params: {
        language_code: language_code,
      },
      headers: {
        accept: "application/json",
      },
    });
    let validLang = false;
    langs.data.forEach((lang: Record<string, string>) => {
      if (lang.value == language_code) validLang = true;
    });
    if (!validLang) {
      return null;
    }
    const docs = await axios.get(`${BASE_URL}/tigerpythondocs`, {
      params: {
        language_code: language_code,
        version: "web_tiger_python",
      },
      headers: {
        accept: "application/json",
      },
    });
    return docs;
  } catch (error) {
    // alert.handleErrorResponse(error);
  }
};

let lang = "";

export const routeUpdater = ref(0);

/**
 * Reloads the current route. Used when the routes are updated
 */
async function refreshRouter(): Promise<void> {
  let currRoute = router.currentRoute.value.fullPath;
  // push different string to update router
  loadCleanItems();
  await router.push(currRoute + "refresh");
  await router.push(currRoute);
}

/**
 * Function to load the Tutorials if not already loaded.
 */
export async function loadDocs(): Promise<void> {
  if (lang == i18n.global.locale.value) {
    return;
  }
  // Get the list of routes from the router
  const currentRoutes = router.getRoutes();

  // Loop through each route and remove it by its name
  currentRoutes.forEach((route) => {
    router.removeRoute(route.name!);
  });

  lang = i18n.global.locale.value;
  let docs = await getDocs(lang);
  if (docs == null) {
    router.addRoute({
      path: "/:pathMatch(.*)*",
      name: "InvalidLanguage",
      component: TutorialNotFound,
    });
    await refreshRouter();
    return;
  }
  let data = docs!.data[lang];
  docsRef.value = data;

  router.addRoute({
    path: "",
    name: "root",
    component: TutorialMenu,
  });
  for (let meta in data) {
    let metaPath = "/" + meta;
    let metaLoc = data[meta]["loc"] as string;
    let metaCrumbs = [{ title: metaLoc, to: metaPath }];
    router.addRoute({
      path: metaPath,
      name: metaLoc,
      component: TutorialMenu,
      props: {
        crumbs: metaCrumbs,
      },
    });
    for (let cat in data[meta]["data"]) {
      let catPath = "/" + meta + "/" + cat;
      let catLoc = data[meta]["data"][cat]["loc"] as string;
      let catCrumbs = [...metaCrumbs, { title: catLoc, to: catPath }];
      router.addRoute({
        path: catPath,
        name: catLoc,
        component: TutorialMenu,
        props: {
          crumbs: catCrumbs,
        },
      });
      for (let lib in data[meta]["data"][cat]["data"]) {
        let libPath = "/" + meta + "/" + cat + "/" + lib;
        let libLoc = lib;
        let libCrumbs = [...catCrumbs, { title: libLoc, to: libPath }];
        let tutorialContentObj = data[meta]["data"][cat]["data"][lib][
          "data"
        ] as Record<string, Object>;
        router.addRoute({
          path: libPath,
          name: libLoc,
          props: {
            tutorialContent: Object.keys(tutorialContentObj).map(
              (key: string) => {
                return { ...tutorialContentObj[key], title: key };
              },
            ),
            crumbs: libCrumbs,
          },
          component: TutorialPage,
        });
      }
    }
  }
  router.addRoute({
    path: "/:pathMatch(.*)*",
    name: "404",
    component: Tutorial404,
  });
  await refreshRouter();
}

const routes = [
  {
    path: "/",
    name: "root",
    component: TutorialMenu,
  },
  {
    path: "/oauth/callback",
    name: "OAuthCallback",
    component: OAuthCallback,
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.afterEach((to, from) => {
  // handle animations
  const toDepth = to.path.split(/\/./).length;
  const fromDepth = from.path.split(/\/./).length;
  to.meta.transition = toDepth < fromDepth ? "slide-right" : "slide-left";
  // if there is only one in the current menu, automatically go into or out of the folder
  let menu_items = router
    .getRoutes()
    .filter(
      (el) =>
        el.path.startsWith(to.path) &&
        el.path.split(/\/./).length == to.path.split(/\/./).length + 1,
    );
  if (to.query.skip && menu_items.length == 1 && to.path != from.path) {
    if (to.path.length > from.path.length) {
      router.push({ path: menu_items[0].path, query: { skip: "true" } });
    } else {
      router.push({
        path: to.path.slice(0, to.path.lastIndexOf("/")),
        query: { skip: "true" },
      });
    }
  }
  // scroll to the function specified in the hash, if specified
  if (to.hash.slice(1)) {
    document
      .getElementById(to.hash.slice(1))
      ?.scrollIntoView({ behavior: "smooth" });
  }

  // Preserve query parameters for OAuth callback route
  if (to.path === "/oauth/callback") {
    // Don't modify the URL for OAuth callback - it needs the query parameters
    console.log("Skipping history.replaceState for OAuth callback route");
  } else {
    window.history.replaceState({}, document.title, to.path + to.hash);
  }
});

export default router;
