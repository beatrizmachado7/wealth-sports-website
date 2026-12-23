import type { Page } from '@playwright/test';
/** Seleciona um elemento do website no editor (o mesmo caminho do clique: mensagem para o agente que corre no website). */
export async function pick(page: Page, kind: 'section' | 'image' | 'text', id: string) {
  await page.evaluate(([k, i]) => (document.querySelector('#frame') as HTMLIFrameElement).contentWindow!.postMessage({ wc: 1, t: 'select', kind: k, id: i }, location.origin), [kind, id]);
}
