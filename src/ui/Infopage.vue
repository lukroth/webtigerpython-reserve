<template>
  <v-dialog
    v-model="infoPageOpen"
    class="pa-4"
    max-width="800"
    location="bottom"
  >
    <v-card id="infoPage">
      <v-card-title class="vss-movable bg-primary">{{
        $t("info-page.title")
      }}</v-card-title>
      <v-expansion-panels variant="accordion">
        <v-expansion-panel>
          <v-expansion-panel-title>
            <v-icon start end>mdi-link</v-icon>
            {{ $t("info-page.links.title") }}
          </v-expansion-panel-title>
          <v-expansion-panel-text>
            <v-list-item
              target="_blank"
              rel="noopener noreferrer"
              href="https://tigerjython.com"
              >tigerjython.com</v-list-item
            >
            <!-- <v-list-item
              target="_blank"
              rel="noopener noreferrer"
              href="https://userdocs.tigerjython.com/"
              >{{ $t("info-page.links.user-docs") }}</v-list-item
            >-->
            <v-list-item
              target="_blank"
              rel="noopener noreferrer"
              :href="
                locale == 'de'
                  ? 'https://python-online.ch/de'
                  : 'https://python-online.ch/en'
              "
              >{{ $t("info-page.links.python-online") }}</v-list-item
            >
            <v-list-item
              target="_blank"
              rel="noopener noreferrer"
              href="https://docs.webtigerpython.ethz.ch/url-arguments.html"
              >{{ $t("info-page.links.url-arguments") }}</v-list-item
            >
            <v-list-item
              target="_blank"
              rel="noopener noreferrer"
              href="https://docs.webtigerpython.ethz.ch/iframe.html"
              >{{ $t("info-page.links.iframe") }}</v-list-item
            >
            <v-list-item
              target="_blank"
              rel="noopener noreferrer"
              href="https://docs.webtigerpython.ethz.ch/teachers.html"
              >{{ $t("info-page.links.teachers") }}</v-list-item
            >
          </v-expansion-panel-text>
        </v-expansion-panel>
        <v-expansion-panel>
          <v-expansion-panel-title>
            <v-icon start end>mdi-star-circle-outline</v-icon>
            {{ $t("info-page.features.title") }}
          </v-expansion-panel-title>
          <v-expansion-panel-text>
            <v-list-item
              target="_blank"
              rel="noopener noreferrer"
              :href="
                window.location.href +
                '?code=NobwRAdghgtgpmAXGGUCWEB0AHAnmAGjABMoAXKJMAMwCcB7GAAgHMyBXWsgGzibRjZ6XJgCoAOhEnE41JgGcAjuyi04ACnkBKREz1NJ-pmuxxy6gCw6DEI0erCA7quKatNu_t7Uy6gJwADFqGdpKoANZwACqcPBrBEPJwZAAKcBAAwvTcwuriYGrE-QlKKmrqABxBkt6-AIxVJclpmdm5-Sxq6cWSpaoaAKxBYAC-ALpAA'
              "
              >{{ $t("info-page.features.turtle") }}</v-list-item
            >
            <v-list-item
              target="_blank"
              rel="noopener noreferrer"
              :href="
                window.location.href +
                '?code=NobwRAdghgtgpmAXGGUCWEB0AHAnmAGjABMoAXKJMAMwCcB7GAAgHNsoI4AbJtGberTJMAVAB0IE1AGs4AcQAKHbgAoAtAGYADASbbdOpgDYtASgkSAHkwC8TTVokB3ABZoucJtYA8d7YgkmIN5qLyZfJi0AiGDYpgBnODIAYXouQRUxFCgWOAgKLPMY4O5ExFjAuKDElLSMrIBjXA5CyqCuDDgVQwBWQ0sDItjrO2sAaiYARjamYm4oXBU-ookwAF8AXSA'
              "
              >{{ $t("info-page.features.gpanel") }}</v-list-item
            >
            <v-list-item
              target="_blank"
              rel="noopener noreferrer"
              :href="
                window.location.href +
                '?code=NobwRAdghgtgpmAXGGUCWEB0AHAnmAGjABMoAXKJMAMwCcB7GAAhjQGMGAjNMptGbPVq8AVAB0IdRiwCuAZ3Z8BQ0RIkB3ABZoANnCYAVWjLiIJTC32pNOMsmXoQA-lEzqocp9lpw5cuMQAFACUZhCWEUzYOlC4gQBSAKoAsgAKTompweaWaNa29o5OnG4eXj5-ASFhkZbRsQkp6QAiAPIA6gBy2eGWcnpw2IEAjAAMwWAAvgC6QA&device=micro%3Abit'
              "
              >{{ $t("info-page.features.robotics") }}</v-list-item
            >
            <v-list-item target="_blank" rel="noopener noreferrer">{{
              $t("info-page.features.errors")
            }}</v-list-item>
            <v-list-item
              target="_blank"
              rel="noopener noreferrer"
              href="https://pyodide.org/en/stable/usage/packages-in-pyodide.html"
              >{{ $t("info-page.features.pyodide") }}</v-list-item
            >
          </v-expansion-panel-text>
        </v-expansion-panel>
        <v-expansion-panel>
          <v-expansion-panel-title>
            <v-icon start end>mdi-account-box</v-icon>
            {{ $t("info-page.contact.title") }}
          </v-expansion-panel-title>
          <v-expansion-panel-text>
            <v-list-item target="_blank" rel="noopener noreferrer">{{
              $t("info-page.contact.text")
            }}</v-list-item>
          </v-expansion-panel-text>
        </v-expansion-panel>
        <v-expansion-panel>
          <v-expansion-panel-title>
            <v-icon start end>mdi-trophy-award</v-icon>
            {{ $t("info-page.credits.title") }}
          </v-expansion-panel-title>
          <v-expansion-panel-text>
            <div class="text-left ga-2">
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://axios-http.com/"
                >Axios</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://github.com/joaquimserafim/base64-url"
                >base64-url</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://codemirror.net/"
                >Codemirror</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://github.com/GoogleChromeLabs/comlink"
                >Comlink</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://github.com/alexmojaki/comsync"
                >Comsync</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://d3js.org/"
                >D3.js</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://github.com/ARMmbed/dapjs"
                >dapjs</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://github.com/eligrey/FileSaver.js"
                >FileSaver</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://flagicons.lipis.dev/"
                >Flag Icons</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://fusejs.io/"
                >Fuse.js</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://friendly-traceback.github.io/docs/"
                >friendly-traceback</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://hammerjs.github.io/"
                >hammerjs</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://lodash.com/"
                >Lodash</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://pieroxy.net/blog/pages/lz-string/index.html"
                >LZ-String</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://github.com/mqttjs/MQTT.js#readme"
                >MQTT.js</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://phaser.io/"
                >Phaser</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://github.com/wiserim/phaser-raycaster"
                >Phaser Raycaster</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://pinia.vuejs.org/"
                >Pinia</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://pixijs.com/"
                >pixijs</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://pyodide.org/en/stable/"
                >Pyodide</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://github.com/alexmojaki/pyodide-worker-runner"
                >pyodide-worker-runner</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://sass-lang.com/"
                >Sass</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://github.com/danigb/soundfont-player"
                >Soundfont Player</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://antoniandre.github.io/splitpanes/"
                >Splitpanes</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://sql.js.org/"
                >SQL.js</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://github.com/alexmojaki/sync-message#readme"
                >sync-message</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://github.com/eXponenta/tess2.js"
                >tess2-ts</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://github.com/Tonejs/Tone.js"
                >Tone.js</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://github.com/chaosprint/vite-plugin-cross-origin-isolation#readme"
                >vite-plugin-cross-origin-isolation</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://vuejs.org/"
                >Vue</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://github.surmon.me/vue-codemirror"
                >vue-codemirror</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://vue-i18n.intlify.dev/"
                >vue-i18n</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://github.com/cloudacy/vue-markdown-render#readme"
                >vue-markdown-render</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://vuetifyjs.com"
                >Vuetify</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://eemeli.org/yaml/"
                >YAML</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://playwright.dev/"
                >Playwright</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://github.com/vitejs/vite-plugin-vue/tree/main/packages/plugin-vue#readme"
                >@vitejs/plugin-vue</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://vite.dev/"
                >Vite</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://github.com/vite-pwa/vite-plugin-pwa#readme"
                >vite-plugin-pwa</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://fonts.google.com/icons"
                >Material Desing Icons</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://python.microbit.org"
                >micro:bit Python Editor</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://microbit-foundation.github.io/microbit-fs/"
                >microbit-fs</v-chip
              >
              <v-chip
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                href="https://github.com/Tobias-Kohn/TigerPython-Parser"
                >Tiger-Python-Parser</v-chip
              >
            </div>
          </v-expansion-panel-text>
        </v-expansion-panel>
        <v-expansion-panel>
          <v-expansion-panel-title>
            <v-icon start end>mdi-star-circle-outline</v-icon>
            {{ $t("info-page.copyright.title") }}
          </v-expansion-panel-title>
          <v-expansion-panel-text>
            <v-list-item target="_blank" rel="noopener noreferrer"
              ><vue-markdown :source="$t('info-page.copyright.text')" />
            </v-list-item>
          </v-expansion-panel-text>
        </v-expansion-panel>
        <v-divider></v-divider>
        <div className="row" style="text-align: center">
          <a
            target="_blank"
            rel="noopener noreferrer"
            href="https://abz.inf.ethz.ch/"
            ><img
              src="/assets/img/abz-web-logo.png"
              style="height: 36px; margin: 17px"
          /></a>
          <a target="_blank" rel="noopener noreferrer" href="https://ethz.ch/"
            ><img
              src="/assets/img/ethz_logo_black.svg"
              style="height: 50px; margin: 10px"
          /></a>
          <a
            v-if="$i18n.locale != 'de'"
            target="_blank"
            rel="noopener noreferrer"
            href="https://algodi.ethz.ch/"
            ><img
              src="/assets/img/algodi-logo-en.png"
              style="height: 50px; margin: 10px"
          /></a>
          <a
            v-else
            target="_blank"
            rel="noopener noreferrer"
            href="https://algodi.ethz.ch/"
            ><img
              src="/assets/img/algodi-logo-de.png"
              style="height: 50px; margin: 10px"
          /></a>
        </div>
      </v-expansion-panels>
      <v-card-actions class="justify-center">
        <v-btn
          color="blue"
          @click="infoPageOpen = false"
          id="infopage-confirm"
          variant="flat"
          >{{ $t("info-page.close") }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script lang="ts">
import { appStateStore } from "@/appStateStore";
import { i18n } from "@/localisation";
import { storeToRefs } from "pinia";
import { defineComponent } from "vue";
import VueMarkdown from "vue-markdown-render";

export default defineComponent({
  components: { VueMarkdown },
  setup() {
    const { infoPageOpen } = storeToRefs(appStateStore());

    // Access the sections directly from the translation file
    const sections = {
      features: {
        title: "info-page.sections.features.title",
        text: "info-page.sections.features.text",
        icon: "mdi-star-circle-outline",
      },
      contact: {
        title: "info-page.sections.contact.title",
        text: "info-page.sections.contact.text",
        icon: "mdi-account-box",
      },
      credits: {
        title: "info-page.sections.credits.title",
        text: "info-page.sections.credits.text",
        icon: "mdi-trophy-award",
      },
      copyright: {
        title: "info-page.sections.copyright.title",
        text: "info-page.sections.copyright.text",
        icon: "mdi-copyright",
      },
    };

    return {
      infoPageOpen,
      sections,
      window,
      locale: i18n.global.locale,
    };
  },
});
</script>

<style></style>
