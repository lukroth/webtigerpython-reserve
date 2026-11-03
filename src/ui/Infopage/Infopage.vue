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
            <v-icon start end>mdi-toolbox-outline</v-icon>
            {{ $t("info-page.libraries.title") }}
          </v-expansion-panel-title>
          <v-expansion-panel-text>
            <div class="text-left ga-2">
              <v-chip
                v-for="library in libraries"
                :key="library.name"
                class="ma-1"
                target="_blank"
                rel="noopener noreferrer"
                :href="library.href"
                >{{ library.name }}</v-chip
              >
            </div>
            <v-btn
              variant="text"
              size="small"
              class="mt-2"
              @click="thirdPartyLicensesOpen = true"
              >{{ $t("info-page.libraries.view-licenses") }}</v-btn
            >
          </v-expansion-panel-text>
        </v-expansion-panel>
        <v-expansion-panel>
          <v-expansion-panel-title>
            <v-icon start end>mdi-account-group</v-icon>
            {{ $t("info-page.contributors.title") }}
          </v-expansion-panel-title>
          <v-expansion-panel-text>
            <v-list density="compact">
              <v-list-item
                v-for="contributor in contributors"
                :key="contributor.name"
                :title="contributor.name"
                :subtitle="contributor.role"
              ></v-list-item>
              <v-list-subheader>{{
                $t("info-page.minor-contributions")
              }}</v-list-subheader>
              <v-list-item
                v-for="name in minorContributors"
                :key="name"
                :title="name"
              ></v-list-item>
            </v-list>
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
  <ThirdPartyLicenses v-model="thirdPartyLicensesOpen" />
</template>

<script lang="ts">
import { appStateStore } from "@/appStateStore";
import { i18n } from "@/localisation";
import { storeToRefs } from "pinia";
import { defineComponent, ref } from "vue";
import VueMarkdown from "vue-markdown-render";
import YAML from "yaml";
import contributorsYaml from "./contributors.yaml?raw";
import librariesYaml from "./libraries.yaml?raw";
import ThirdPartyLicenses from "./ThirdPartyLicenses.vue";

const { contributors, minorContributors } = YAML.parse(contributorsYaml);
const libraries = YAML.parse(librariesYaml);

export default defineComponent({
  components: { VueMarkdown, ThirdPartyLicenses },
  setup() {
    const { infoPageOpen } = storeToRefs(appStateStore());
    const thirdPartyLicensesOpen = ref(false);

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
      contributors,
      minorContributors,
      libraries,
      thirdPartyLicensesOpen,
      window,
      locale: i18n.global.locale,
    };
  },
});
</script>

<style></style>
