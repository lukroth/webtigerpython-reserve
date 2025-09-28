<template>
  <div id="game-container"></div>
</template>

<script setup lang="ts">
import Phaser from "phaser";
import { storeToRefs } from "pinia";
import { onMounted, onUnmounted, ref } from "vue";
import { EventBus } from "./EventBus";
import StartGame from "./phaserGameConfig";
import { simulatorLevelStore } from "./scenes/simulatorLevelStore";

const scene = ref<Phaser.Scene | null>(null);
const { game } = storeToRefs(simulatorLevelStore());
const emit = defineEmits(["current-active-scene"]);

onMounted(() => {
  game.value = StartGame("game-container");

  EventBus.on("current-scene-ready", (scene_instance: Phaser.Scene) => {
    emit("current-active-scene", scene_instance);
    scene.value = scene_instance;
  });
});

onUnmounted(() => {
  if (game.value) {
    game.value.destroy(true);
    game.value = null;
  }
});

defineExpose({ scene, game });
</script>
