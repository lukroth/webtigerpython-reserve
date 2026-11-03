/**
 *
 * @param code Python script
 * @returns a TigerPython script with loops replaced
 */
export function replaceTPloops(code: string) {
  let processedCode = code;

  // Patterns (no global flag when we need capture groups via exec)
  const infiniteLoopRegex = /repeat *:/;
  const loopRegex = /repeat +(.*?) *:/;
  const loopRegexNoBlank = /repeat\((.*?)\) *:/;

  // This is for repeat without argument
  processedCode = processedCode.replace(/repeat *:/g, "while True:");

  // This is for repeat with argument e.g. repeat 5:
  processedCode = processedCode.replace(
    /repeat +(.*?) *:/g,
    (_match, p1: string) => {
      return `for _ in range(int(${p1})):`;
    },
  );

  // This is for repeat with argument if there is no space between repeat and the argument, the argument has to be in parenthesis in this case e.g. repeat(4):
  processedCode = processedCode.replace(
    /repeat\((.*?)\) *:/g,
    (_match, p1: string) => {
      return `for _ in range(int(${p1})):`;
    },
  );

  return processedCode;
}
