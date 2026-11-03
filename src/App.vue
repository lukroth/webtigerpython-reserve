<template>
  <v-app style="overflow: hidden">
    <!-- Show router-view for OAuth callback route -->
    <router-view v-if="isOAuthRoute" />

    <!-- Normal app layout for all other routes -->
    <v-layout v-else>
      <TopBar />
      <OptionsDrawer />
      <v-main style="height: 100dvh">
        <MainWindow></MainWindow>
      </v-main>
    </v-layout>
    <UserInput v-if="!isOAuthRoute" />
    <GitInfo v-if="!isOAuthRoute" />
    <GitChangesConfirm v-if="!isOAuthRoute" />
    <Infopage v-if="!isOAuthRoute" />
    <ConsentForm v-if="!isOAuthRoute" />
  </v-app>
</template>

<script lang="ts">
import { computed, defineComponent } from "vue";
import { useRoute } from "vue-router";
import ConsentForm from "./ui/ConsentForm.vue";
import GitChangesConfirm from "./ui/GitWindows/GitChangesConfirm.vue";
import GitInfo from "./ui/GitWindows/GitInfo.vue";
import Infopage from "./ui/Infopage/Infopage.vue";
import MainWindow from "./ui/MainWindow.vue";
import OptionsDrawer from "./ui/OptionsDrawer/OptionsDrawer.vue";
import TopBar from "./ui/TopBar/TopBar.vue";
import UserInput from "./ui/UserInput/UserInput.vue";

export default defineComponent({
  components: {
    MainWindow,
    UserInput,
    GitInfo,
    GitChangesConfirm,
    TopBar,
    OptionsDrawer,
    Infopage,
    ConsentForm,
  },
  setup() {
    const route = useRoute();

    // Check if we're on an OAuth route
    const isOAuthRoute = computed(() => {
      return route.path.startsWith("/oauth/");
    });

    return {
      isOAuthRoute,
    };
  },
});
// Make popup windows draggable
(function () {
  const d: any = {};
  const isMovable = (targ: any) => {
    try {
      return targ.classList?.contains("vss-movable");
    } catch {
      return false;
    }
  };
  document.addEventListener("mousedown", (e: any) => {
    const closestDialog = e.target.closest(".v-overlay__content");
    const title = closestDialog?.querySelector(".v-card-title");
    if (
      (e.button === 0 && closestDialog != null && isMovable(e.target)) ||
      isMovable(e.target.parentNode)
    ) {
      d.el = closestDialog; // movable element
      d.handle = title; // enable dlg to be moved down beyond bottom
      d.mouseStartX = e.clientX;
      d.mouseStartY = e.clientY;
      d.elStartX = d.el.getBoundingClientRect().left;
      d.elStartY = d.el.getBoundingClientRect().top;
      d.el.style.position = "fixed";
      d.el.style.margin = 0;
      d.oldTransition = d.el.style.transition;
      d.el.style.transition = "none";
    }
  });
  document.addEventListener("mousemove", (e) => {
    if (d.el === undefined) return;
    d.el.style.left =
      Math.min(
        Math.max(d.elStartX + e.clientX - d.mouseStartX, 0),
        window.innerWidth - d.el.getBoundingClientRect().width,
      ) + "px";
    d.el.style.top =
      Math.min(
        Math.max(d.elStartY + e.clientY - d.mouseStartY, 0),
        window.innerHeight - d.handle.getBoundingClientRect().height,
      ) + "px";
  });
  document.addEventListener("mouseup", () => {
    if (d.el === undefined) return;
    d.el.style.transition = d.oldTransition;
    d.el = undefined;
  });
})();
</script>

<style>
html,
body {
  overflow: hidden !important;
}

.v-overlay.v-dialog .vss-movable {
  cursor: grab;
}
.v-overlay.v-dialog .vss-movable:hover {
  background-color: #eee;
}
.v-overlay.v-dialog .vss-movable:active {
  cursor: grabbing;
}

.noselect {
  -webkit-touch-callout: none; /* iOS Safari */
  -webkit-user-select: none; /* Safari */
  -khtml-user-select: none; /* Konqueror HTML */
  -moz-user-select: none; /* Old versions of Firefox */
  -ms-user-select: none; /* Internet Explorer/Edge */
  user-select: none; /* Non-prefixed version, currently
                                  supported by Chrome, Edge, Opera and Firefox */
}
</style>
