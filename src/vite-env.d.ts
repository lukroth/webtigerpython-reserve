/// <reference types="vite/client" />

declare module "*.vue" {
  import type { DefineComponent } from "vue";
  const component: DefineComponent<{}, {}, any>;
  export default component;
}

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string;
  readonly VITE_WTP_API_BASE_URL: string;
  readonly VITE_OXOCARD_API_URL: string;
  readonly VITE_MQTT_BROKER_URL: string;
  readonly VITE_DATA_COLLECTOR_URL: string;
  readonly VITE_VANILLA_PYTHON: string;
  // OAuth Provider Configuration
  readonly VITE_MICROSOFT_CLIENT_ID?: string;
  readonly VITE_MICROSOFT_TENANT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
