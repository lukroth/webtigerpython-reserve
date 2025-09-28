import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";

const myHighlightStyle = HighlightStyle.define([
  {
    tag: tags.keyword,
    color: "rgb(var(--v-theme-keyword))",
    fontWeight: "bold",
  },
  { tag: tags.string, color: "rgb(var(--v-theme-string))" },
  { tag: tags.number, color: "rgb(var(--v-theme-number))" },
  { tag: tags.bool, color: "rgb(var(--v-theme-bool))" },
  { tag: tags.null, color: "rgb(var(--v-theme-null))" },
  {
    tag: tags.comment,
    color: "rgb(var(--v-theme-comment))",
    fontStyle: "italic",
  },
]);

export const syntaxHighlightExtension = syntaxHighlighting(myHighlightStyle);
