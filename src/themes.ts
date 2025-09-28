//@ts-ignore
import { ThemeDefinition } from "vuetify/lib/framework.mjs";

export const LightTheme: ThemeDefinition = {
  dark: false,
  colors: {
    title: "#333333",
    background: "#FFFFFF",
    surface: "#FdFFFF",
    primary: "#d4d4d4",
    "on-primary": "#000000",
    secondary: "#FFDDAA",
    "secondary-vanilla": "#c4e2ffff",
    lineno: "#6c6c6c",
    linefocusbg: "#e2f2ff",
    error: "#B00020",
    info: "#2196F3",
    success: "#4CAF50",
    warning: "#FB8C00",
    keyword: "#0033AA",
    string: "#CC6600",
    number: "#CC3300",
    bool: "#770088",
    null: "#770088",
    comment: "#008000",
  },
};

export const DarkTheme: ThemeDefinition = {
  dark: true,
  colors: {
    title: "#DDDDDD",
    background: "#222222",
    surface: "#333333",
    primary: "#444444",
    "on-primary": "#FFFFFF",
    secondary: "#8C6A3F",
    "secondary-vanilla": "#4A6E8A",
    lineno: "#ccccccff",
    linefocusbg: "#637786ff",
    error: "#CF6679",
    info: "#2196F3",
    success: "#4CAF50",
    warning: "#FB8C00",
    keyword: "#91b2ff",
    string: "#ffb366",
    number: "#ff8c66",
    bool: "#f39bff",
    null: "#f39bff",
    comment: "#40ff40",
  },
};
