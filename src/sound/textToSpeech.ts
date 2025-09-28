import { appStateStore } from "@/appStateStore";
import { i18n } from "@/localisation";

export function searchVoice(
  voices: SpeechSynthesisVoice[],
  lang: string,
): SpeechSynthesisVoice {
  return (
    voices.find((voice) => voice.lang.includes(lang)) ||
    voices.find((voice) => voice.lang.includes("en")) ||
    (() => {
      throw new Error("No voice found");
    })()
  );
}

export function translateCodeSigns(text: string, lang: string): string {
  // @ts-ignore
  const { t } = i18n.global;
  const signs: Record<string, string> = {
    "(": "cursoractivity.open-bracket",
    ")": "cursoractivity.close-bracket",
    ":": "cursoractivity.colon",
    "{": "cursoractivity.open-curly-bracket",
    "}": "cursoractivity.close-curly-bracket",
    ",": "cursoractivity.comma",
    '"': "cursoractivity.quotation-mark",
    "\t": "cursoractivity.tab",
    "    ": "cursoractivity.tab",
    "'": "cursoractivity.apostrophe",
    "/": "cursoractivity.slash",
    "-": "cursoractivity.hyphen",
    "[": "cursoractivity.open-square-bracket",
    "]": "cursoractivity.close-square-bracket",
    "\\": "cursoractivity.backslash",
    "|": "cursoractivity.pipe",
    "^": "cursoractivity.caret",
    "*": "cursoractivity.asterisk",
    "=": "cursoractivity.equals",
    "<": "cursoractivity.less-than",
    ">": "cursoractivity.greater-than",
    "!": "cursoractivity.exclamation",
    "~": "cursoractivity.tilde",
  };

  return Object.entries(signs).reduce(
    (modifiedText, [sign, key]) =>
      modifiedText.replaceAll(
        sign,
        ` ${t(key, {}, { locale: lang as "en" | "de" | "fr" | "es" | "it" | "ru" })} `,
      ),
    text,
  );
}

const synth = window.speechSynthesis;
let isAborted = false;

export function abortSpeech() {
  synth.cancel();
}

export function speakCode(text: string) {
  const voices = synth.getVoices();
  const locale = i18n.global.locale.value;
  const voice = searchVoice(voices, locale);
  const lang = voice.lang.includes(locale) ? locale : "en";
  const translatedCode = translateCodeSigns(text, lang);
  const rate = appStateStore().voiceRate / 100 + 0.5;

  synth.cancel();
  isAborted = false;

  const codeLines = translatedCode.split("\n");

  function speakLine(index: number) {
    if (isAborted || index >= codeLines.length) return;

    const utterance = new SpeechSynthesisUtterance(codeLines[index]);
    Object.assign(utterance, {
      voice,
      rate,
      onend: () => !isAborted && speakLine(index + 1),
    });

    synth.speak(utterance);
  }

  speakLine(0);
}
