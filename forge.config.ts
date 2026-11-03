import { MakerDeb } from "@electron-forge/maker-deb";
import { MakerDMG } from "@electron-forge/maker-dmg";
import { MakerSquirrel } from "@electron-forge/maker-squirrel";
import { AutoUnpackNativesPlugin } from "@electron-forge/plugin-auto-unpack-natives";
import { FusesPlugin } from "@electron-forge/plugin-fuses";
import { VitePlugin } from "@electron-forge/plugin-vite";
import type { ForgeConfig } from "@electron-forge/shared-types";
import { FuseV1Options, FuseVersion } from "@electron/fuses";
import packageJson from "./package.json";

const config: ForgeConfig = {
  packagerConfig: {
    asar: true,
    icon: "electron/icons/icon",
    name: "WebTigerPython",
    executableName:
      process.platform === "darwin" ? "WebTigerPython" : "webtigerpython",
  },
  rebuildConfig: {},
  makers: [
    new MakerSquirrel(
      {
        setupIcon: "electron/icons/icon.ico",
        setupExe: `WebTigerPython-${packageJson.version}.exe`,
        noMsi: true,
      },
      ["win32"],
    ),
    new MakerDMG(
      {
        icon: "electron/assets/dmg-icon.icns",
        background: "electron/assets/dmg-background.png",
        iconSize: 128,
        contents: (opts) => {
          return [
            {
              x: 180,
              y: 240,
              type: "file",
              path: opts.appPath,
            },
            {
              x: 480,
              y: 240,
              type: "link",
              path: "/Applications",
            },
          ];
        },
        overwrite: true,
      },
      ["darwin"],
    ),
    new MakerDeb(
      {
        options: {
          bin: "webtigerpython",
          name: "WebTigerPython",
          genericName: "Python IDE",
          icon: "electron/icons/icon.png",
          categories: ["Development", "Education"],
        },
      },
      ["linux"],
    ),
  ],
  plugins: [
    new VitePlugin({
      build: [
        {
          entry: "electron/main.js",
          config: "vite.main.config.ts",
          target: "main",
        },
        {
          entry: "electron/preload.ts",
          config: "vite.preload.config.ts",
          target: "preload",
        },
      ],
      renderer: [
        {
          name: "main_window",
          config: "vite.config.ts",
        },
      ],
    }),
    new AutoUnpackNativesPlugin({}),
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};

export default config;
