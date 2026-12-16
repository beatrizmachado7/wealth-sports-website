/** Configuração central das redes sociais (única fonte: src/data/social.json). */
import cfg from '../data/social.json';
import { validateSocial, socialLis, type SocialConfig } from '../../wc/core/social';

export const social: SocialConfig = validateSocial(cfg);
export const socialVisible = social.items.filter((i) => i.visible);
export const socialUrl = (id: string) => social.items.find((i) => i.id === id && i.visible)?.url ?? '';
export const socialHtml = (opt: { text?: boolean } = {}) => socialLis(social, opt);
