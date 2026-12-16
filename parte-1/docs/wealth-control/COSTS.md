# Wealth Control — Custos (verificado a 14 dez 2026)

Fonte: documentação oficial da Netlify (planos por créditos): https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/ e https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/how-credits-work/

## Regras do plano Free (por créditos)
- 300 créditos/mês, com limite rígido e sem recarga automática.
- Deploy de produção: 15 créditos. Deploy Previews, branch deploys, deploys falhados e rollbacks: 0.
- Largura de banda: 20 créditos por GB. Pedidos web (incluindo funções): 2 créditos por 10 000 pedidos. Computação das funções: 10 créditos por GB-hora. Forms: grátis.
- Com os créditos esgotados, os projetos são pausados (visitantes veem "Site not available").
- Não encontrei, nessas páginas, o preço dos Blobs nem os limites de tamanho/tempo das Functions: por confirmar.

## Consequência para a publicação
Cada publicação no site principal é um deploy de produção (15 créditos). Num plano de 300 créditos, 10 publicações por mês gastam 150. Recomendação: agrupar alterações numa só publicação (já previsto) e usar rascunhos/previews (custo 0) para validar.

## Por confirmar com a conta real
O plano atual da conta aparece como `nf_team_dev`. É preciso confirmar na página de faturação do Netlify o saldo de créditos e se o plano é Free ou outro. Não garanto custo zero sem essa confirmação.
