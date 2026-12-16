import { test, expect } from '@playwright/test';
import { validate, visualCss } from '../../wc/core/visual.ts';
import { PAGES } from '../../wc/core/registry.ts';

test('fundo e visibilidade de secção: validação e CSS', () => {
  const reg = PAGES.home.registry; const sec = reg.sections.find((s) => s.mode === 'min' || s.mode === 'hero')!;
  const st = validate({ version: 1, page: 'home', texts: {}, styles: { [sec.id]: { desktop: { bg: '#112233', hidden: 1 }, tablet: { bg: 'red; background:url(x)' } } }, images: {}, lists: {} }, reg) as any;
  expect(st.styles[sec.id].desktop.bg).toBe('#112233');
  expect(st.styles[sec.id].tablet).toBeUndefined();
  const css = visualCss(st, reg);
  expect(css).toContain('html:not(.wc-edit)');
  expect(css).not.toContain('url(');
});
