export {
  astroHighlighter,
  cssHighlighter,
  diffHighlighter,
  htmlHighlighter,
  javascriptHighlighter,
  jsonHighlighter,
  litHighlighter,
  scssHighlighter,
  shellHighlighter,
  sqlHighlighter,
  typescriptHighlighter,
  vueHighlighter,
  xmlHighlighter,
} from './languages.js';
export { createCodeHighlighter, type CodeHighlighterDefinition } from './tokenizer.js';
export {
  createRoutedHighlighter,
  type CodeHighlighterResolver,
  type CodeRegion,
  type CodeRegionRouter,
  type RoutedHighlighterOptions,
} from '../regions.js';
export {
  cHighlighter,
  cppHighlighter,
  csharpHighlighter,
  goHighlighter,
  javaHighlighter,
  kotlinHighlighter,
  rustHighlighter,
  swiftHighlighter,
  systemsHighlighters,
} from './systems.js';
export {
  luaHighlighter,
  phpHighlighter,
  pythonHighlighter,
  rubyHighlighter,
  scriptingHighlighters,
} from './scripting.js';
export {
  dockerfileHighlighter,
  graphqlHighlighter,
  httpHighlighter,
  iniHighlighter,
  makefileHighlighter,
  structuredHighlighters,
  tomlHighlighter,
  yamlHighlighter,
} from './structured.js';
export { markdownHighlighter } from './markdown.js';
export { mermaidHighlighter } from './mermaid.js';
export { jsxHighlighter, tsxHighlighter } from './jsx.js';

import {
  astroHighlighter,
  cssHighlighter,
  diffHighlighter,
  htmlHighlighter,
  javascriptHighlighter,
  jsonHighlighter,
  litHighlighter,
  scssHighlighter,
  shellHighlighter,
  sqlHighlighter,
  typescriptHighlighter,
  vueHighlighter,
  xmlHighlighter,
} from './languages.js';
import { systemsHighlighters } from './systems.js';
import { scriptingHighlighters } from './scripting.js';
import { structuredHighlighters } from './structured.js';
import { markdownHighlighter } from './markdown.js';
import { mermaidHighlighter } from './mermaid.js';
import { jsxHighlighter, tsxHighlighter } from './jsx.js';

/** Every built-in highlighter, for documentation and playgrounds only. */
export const allHighlighters = [
  javascriptHighlighter,
  typescriptHighlighter,
  jsxHighlighter,
  tsxHighlighter,
  jsonHighlighter,
  cssHighlighter,
  scssHighlighter,
  htmlHighlighter,
  vueHighlighter,
  astroHighlighter,
  xmlHighlighter,
  litHighlighter,
  shellHighlighter,
  sqlHighlighter,
  diffHighlighter,
  ...systemsHighlighters,
  ...scriptingHighlighters,
  ...structuredHighlighters,
  markdownHighlighter,
  mermaidHighlighter,
] as const;
