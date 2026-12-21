import { configureLocalization, type StrResult, type TemplateLike } from '@lit/localize';
import { templates as spanish } from '../packages/core/src/generated/es.js';

const PSEUDO_LOCALE = 'en-XA';

/** Wraps every translated string so expansion is visible in the rendered UI. */
function pseudo(value: string): string {
  return `⟦${value}⟧`;
}

function pseudoTemplate(value: TemplateLike): TemplateLike {
  if (typeof value === 'string') return pseudo(value);
  if (typeof value === 'object' && value !== null && 'strTag' in value) {
    const result = value as StrResult;
    const parts = [...result.strings];
    parts[0] = `⟦${parts[0]}`;
    parts[parts.length - 1] = `${parts[parts.length - 1]}⟧`;
    const strings = Object.assign(parts, {
      raw: [...(result.strings.raw ?? result.strings)],
    }) as unknown as TemplateStringsArray;
    return { strTag: true, strings, values: result.values };
  }
  return value;
}

const templates = Object.fromEntries(
  Object.entries(spanish as Record<string, TemplateLike>).map(([id, value]) => [
    id,
    pseudoTemplate(value),
  ]),
);

const localization = configureLocalization({
  sourceLocale: 'en',
  targetLocales: [PSEUDO_LOCALE],
  loadLocale: async () => ({ templates }),
});

/** Activates the pseudo-locale used by the expansion test. */
export async function configurePseudoLocale(): Promise<void> {
  await localization.setLocale(PSEUDO_LOCALE);
}

/** Restores the source locale after the pseudo-locale test. */
export async function resetPseudoLocale(): Promise<void> {
  await localization.setLocale('en');
}
