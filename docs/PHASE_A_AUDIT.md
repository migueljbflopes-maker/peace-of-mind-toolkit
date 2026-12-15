# Fase A — Auditoria e mapeamento (2026-12-15)

Repositório: `migueljbflopes-maker/peace-of-mind-toolkit`, `main` @ `4f74ca1`.
Especificação de referência: `docs/BOARD_DECISIONS.md` (rev. 2.1).
Nenhum ficheiro da app foi alterado nesta fase.

## 0. Antes de tudo: 3 bloqueios que não são código

1. **Onde corre o am-i-ready.com?** A tarefa A-02 do backlog ("Own Supabase project and hosting", `[HUMAN]`) continua `todo`. Se o domínio ainda serve o projeto Lovable antigo, nenhum commit deste repo chega a produção. Preciso de saber: hosting atual do domínio + qual projeto Supabase está em `.env`.
2. **O `CLAUDE.md` já existe e contradiz o Board.** Diz que o trabalho é guiado por `docs/backlog.md` (48 tarefas `todo`) e trata Panic Button, check-in automático e vault como decisões de arquitetura "settled". O Board mata o Panic Button, as contas e o cloud sync. Não reescrevi o ficheiro (pediste para criar só se não existisse). Proposta no commit C0: acrescentar uma secção "Conversion sprint" que diz que `docs/BOARD_DECISIONS.md` prevalece sobre o backlog até 18 Jan 2027.
3. **`docs/data-inventory.md` não existe**, mas o `CLAUDE.md` exige-o para qualquer dado sensível no servidor. Crio-o no C0 com a regra rev. 2 (servidor guarda só email, sessão Stripe, token, leads, waitlist e respostas do inquérito).

## 1. Mapa do código

### Rotas atuais (`src/App.tsx`)
Públicas: `/`, `/pricing`, `/library`, `/tips`, `/tools/risk`, `/tools/supplies`, `/riskfunnel`, `/purchase-success`, `/claim`, `/privacy`, `/terms`, `/login`, `/auth/callback`.
Conta/premium: `/dashboard`, `/premium/{vault,plans,plans/wizard,red-folder,backup}` (atrás de `MasterKeyGate`: login + master password), `/premium/onboarding`, `/premium/risk`, `/panic`, `/panic/{setup,test,history}`, `/admin/*`.
Nenhuma das rotas do novo funil existe: `/start`, `/result`, `/folder`, `/preview`, `/success`, `/unlock`, `/continuity`, `/continuity/waitlist`, `/72-hour-kit-netherlands-english`.
Nota: `/riskfunnel` já é um segundo funil pago (Google Ads), com wizard próprio em `src/pages/riskFunnel/shared.tsx` e checkout por wallet a 49 €.

### Risk Check (14 passos)
- Schema: `src/components/riskWizard/schema.ts`. 4 secções: location (2), household (3), mobility (1), preparedness (8) = 14.
- UI: `RiskWizardUI.tsx`, `WizardStep.tsx`, `WizardProgress.tsx`, `InterstitialStep.tsx`, `AnalyzingScreen.tsx`, `WizardResults.tsx`. Score: `adapter.ts`. Rascunho: `useDraftPersistence.ts` (localStorage).
- Usado em `/tools/risk` (`src/pages/RiskCalculator.tsx`) e `/premium/risk` (`src/pages/premium/RiskAssessment.tsx`).
- Label duplicado: `schema.ts:160` tem `'Postal code (optional)'` e `WizardStep.tsx:188` acrescenta `(optional)` a todos os campos não obrigatórios.
- Encaixe nas 6 perguntas do Board: país existe; tipo de casa existe (4 opções, passa a 2); animais existe (no/1/2+, passa a none/dog/cat/other); medicação existe dentro de `special_needs` (passa a sim/não); **adultos e crianças em número não existem** (hoje há um bucket 1/2/3–4/5+). Conclusão: não basta "saltar 8 passos" com uma flag. É um schema curto novo (`RISK_WIZARD_SHORT`) que reutiliza os mesmos componentes. Meio dia.

### Gerador de PDF
- `src/lib/pdf/redFolderPdf.ts` (1290 linhas, jsPDF 4), 100 % client-side.
- Hoje gera **5 páginas**: Capa, Contactos & Médico, Supplies, Plan A, Plan B. Total "5" está escrito à mão em `addFooter(n, 5)`.
- Dados vêm de `src/hooks/useRedFolderData.ts`: vault desencriptado + `risk_assessments` e `supplies_plans` do Supabase + planos do IndexedDB. Página: `src/pages/premium/RedFolder.tsx` (exige conta e master password).
- Título no PDF/email: "Personalized Resiliency Plan"; ficheiro `resiliency-plan-<locale>-<data>.pdf`.

### Stripe
- Cliente: `src/pages/Pricing.tsx` (checkout redirect), `src/pages/riskFunnel/RiskFunnel.tsx` + `src/components/StripeGuestWalletModal.tsx` (Apple/Google Pay).
- Edge functions: `create-checkout-session`, `create-guest-checkout`, `create-payment-intent`, `stripe-verify-session`, `complete-guest-purchase`, `complete-express-purchase`, `claim-guest-purchase`, `stripe-webhook`.
- Preço: um Price ID no secret `STRIPE_PRICE_ID_PREMIUM` (bom, já muda sem código). Mas "49 €" está escrito à mão em ~35 sítios da UI (F-24 no backlog, `todo`).
- Pós-pagamento atual: cria utilizador Supabase Auth + magic link + `premium_entitlements`. Ou seja, **modelo de contas**, o oposto do Board. O novo `/success` precisa de uma tabela `purchases` + token de desbloqueio.

### Supabase (o que a app lê/escreve)
Ver secção 2. Tabelas usadas pelo cliente: `risk_assessments`, `supplies_plans`, `vault_items`, `plan_items`, `premium_plans`, `backups`, `exports`, `onboarding_state`, `user_profiles`, `user_vault_keys`, `premium_entitlements`, `panic_*`, `ai_jobs`, `page_views`, `feature_usage`, `user_roles`, tabelas admin.

### Email
Resend. `supabase/functions/stripe-webhook/_utils/email.ts` (`FROM welcome@am-i-ready.com`), `complete-guest-purchase`, `complete-express-purchase`, `send-scheduled-emails` (drip), `checkin-cron`. Templates em `supabase/functions/_shared/templates`.

### i18n e o "leak" de PT
- Strings: `src/i18n/translations.ts` (EN + PT).
- **Causa principal**: `src/i18n/useLocale.ts:19-20` escolhe PT sempre que `navigator.language` começa por `pt`. Num browser em português, a navbar mostra "Preparação", "Entrar", "Desbloquear Premium" (vêm de `t.nav.*`, não são leak). Forçar `en` resolve isto e as ~300 strings `locale === 'pt' ? … : …` espalhadas.
- **Leaks verdadeiros** (PT sem condição): `components/vault/VaultSectionEditor.tsx` (36), `VaultWizard.tsx`, `StorageModeSelector.tsx`, `DataLossWarning.tsx`, `components/RiskOfferModal.tsx:78-79`. Relevante porque o builder de "People" seria tentado a reutilizar o editor do vault: não deve, ou tem de ser limpo primeiro.

## 2. Privacidade (bloqueante)

**Resposta curta: depende de haver sessão iniciada.** Sem login, o Risk Check e o Supplies Planner ficam só em localStorage. Com login, vários módulos enviam respostas em texto claro para o Supabase.

| Onde | O que vai para o servidor | Ficheiro |
|---|---|---|
| Risk Check depois de login | respostas completas, país, **cidade**, score, em **texto claro** (`risk_assessments`) | `hooks/useDraftRecovery.ts:70`, `components/riskWizard/PremiumRiskResults.tsx:153-190`, `pages/premium/RiskAssessment.tsx:73` |
| Risk Check premium | respostas enviadas a um fornecedor de IA | `PremiumRiskResults.tsx:208` → `generate-risk-insights` |
| Supplies Planner com login | tamanho do agregado, respostas, itens marcados em texto claro (`supplies_plans`) | `pages/SuppliesPlanner.tsx:531-649`, `useDraftRecovery.ts:110-142` |
| Vault | só ciphertext (`vault_items`), e só em modo `device-cloud` | `hooks/useVaultSync.ts` |
| Planos A/B | ciphertext (`plan_items`), sobe sempre que premium + online, sem olhar ao modo de armazenamento | `hooks/usePlansSync.ts:99` |
| Plan wizard v2 | encriptado se passarem `encrypt`; linhas antigas em texto claro; contexto enviado a IA | `lib/planWizard2Store.ts`, `planWizard2/PlanWizard2.tsx:146` |
| Onboarding | ciphertext | `onboarding/OnboardingStep2Essentials.tsx`, `OnboardingStep3Plans.tsx` |
| Red Folder | só metadados da exportação | `pages/premium/RedFolder.tsx:156` |
| Analytics próprio | path, referrer, user agent, session id (sem respostas) | `hooks/usePageTracking.ts:35` |

**O que desligar.** O novo funil não tem contas, por isso estes caminhos não disparam para utilizadores novos. Mesmo assim, o builder, o `/start`, o `/result` e o PDF **não podem importar** nenhum destes: `useDraftRecovery`, `PremiumRiskResults` (autosave + IA), `SuppliesPlanner.performAutoSave`, `useVaultSync`, `usePlansSync`, funções cloud de `planWizard2Store`, `useRedFolderData` (lê do Supabase), `lib/backup.ts`, `lib/aiPlanDraft.ts`. Proposta: os módulos novos vivem em `src/funnel/` e um teste falha se algum ficheiro aí importar `@/integrations/supabase/client`, exceto o módulo que grava leads/waitlist/survey (só email, país, tamanho do agregado e respostas do inquérito).

## 3. PDF e preview

- **Geração:** client-side (jsPDF). Bom para a regra de privacidade.
- **Red Folder de 6 páginas + SOS em menos de 1 dia?** Não com segurança. O modelo de dados do gerador é o vault (dezenas de campos) e Planos A/B estruturados pela IA (`GeneratedPlanA/B`). É preciso um adaptador builder → PDF, reordenar páginas (People · Contacts · Plan A/B · 72h supply · Documents · House + SOS) e criar Documents, House e SOS. Os helpers de layout (cabeçalhos, label/valor, rodapé, quebras de página) reutilizam-se. Estimativa: 1,5 dias, partidos em 2 commits de < 1 dia.
- **Preview com blur nas páginas 2–6:** o jsPDF não rasteriza páginas. Renderizar o PDF real no browser obrigaria a acrescentar o pdf.js (dependência nova pesada, problemas conhecidos em Safari/WebViews). **Recomendação: híbrido.** Página 1 desenhada em HTML/CSS com os dados reais do utilizador (é o que prova a personalização) + páginas 2–6 como imagens estáticas do exemplo Jansen, com blur e marca "PREVIEW". Meio dia. É quase o fallback do Board, mas mantém a página 1 real.
- **Nota honesta:** com o PDF gerado no browser, o código que produz o PDF limpo chega também a quem não pagou. O unlock verificado no servidor trava qualquer utilizador normal, mas não um técnico com DevTools. A 29 € aceito o risco; não se deve prometer "proteção" na copy.

## 4. Mockup "The Jansen family"

**Sim.** Fixture fictícia `jansenFamily.ts` → script de build corre o mesmo gerador em Node → PDF → páginas convertidas em WebP (largura fixa, ~50–80 KB cada) com `pdftoppm`, só em desenvolvimento → commit em `public/mockup/`. A landing e o `/preview` usam essas imagens (hero com `width/height` explícitos, páginas 2–6 com `loading="lazy"` para não prejudicar o Lighthouse ≥ 80). Meio dia, depois do PDF v2.

## 5. Download em mobile e WebViews

| Ambiente | `<a download>` com Blob | `navigator.share({files})` | Risco |
|---|---|---|---|
| iOS Safari | funciona (pré-visualização / Ficheiros) | funciona | baixo |
| Android Chrome | funciona | funciona | baixo |
| In-app (Reddit, Facebook, Instagram) | muitas vezes ignorado ou falha sem aviso | inconsistente | **alto** |

O maior risco não é o download: é que o **localStorage do browser interno do Reddit/Facebook é separado do Safari/Chrome**. Quem preenche o folder dentro da app do Reddit e depois abre o link de unlock no Safari encontra o folder vazio.

Plano:
1. Detetar browser interno pelo user agent (`FBAN|FBAV|FB_IAB|Instagram|Reddit|LinkedInApp|TikTok|; wv\)`) **no `/start`, antes de a pessoa escrever alguma coisa**: faixa "Open in Safari/Chrome so your folder stays on your phone" com botão "Copy link" (Android: tentar `intent://…#Intent;scheme=https;package=com.android.chrome;end`). Não bloqueia.
2. `/success`: o Blob é gerado ao carregar a página e ligado a um `<a href=blobURL download="red-folder.pdf">` real (sem `await` entre o toque e o download). Botão secundário "Save or share" só aparece se `navigator.canShare?.({ files: [file] })`. Terceiro recurso "Open PDF" com `window.open(blobURL)`.
3. Se estiver num browser interno no `/success`: destacar o email com o link de unlock e explicar que vai ter de preencher de novo no outro browser (texto já previsto no Board).
4. Testes: Playwright com Chromium e WebKit verifica o evento de download. Os browsers internos não se testam em CI: teste manual de 30 min em iPhone Safari, Android Chrome, app Reddit e app Facebook (tarefa `[HUMAN]`).

## 6. Plano de execução por commits

Um commit = um bloco < 1 dia, com teste e `npm run verify`. Tudo no branch `sprint/…`, um PR por bloco.

| # | Commit | Estimativa |
|---|---|---|
| C0 | docs: secção "Conversion sprint" no `CLAUDE.md`, `docs/data-inventory.md`, copiar `REUNIAO_01_BOARD.md` (fonte da copy da landing) para `docs/` | 0,25 d |
| C1 | `src/config/flags.ts` + forçar EN em `useLocale` + esconder `LanguageSwitcher` (resolve o PT da navbar) | 0,25 d |
| C2 | Navbar com 4 itens, footer só "72-hour supply list", hero com 1 CTA, gating de rotas/nav/pricing pelas flags; teste que falha se aparecer uma das strings proibidas em `src/` | 0,5 d |
| C3 | `src/config/pricing.ts` (29 €, um único sítio) e substituir os ~35 "49 €" escritos à mão | 0,5 d |
| C4 | `/start`: schema curto de 6 passos com os componentes existentes; corrigir "(optional)(optional)"; sem cidade nem código postal | 0,5 d |
| C5 | `/result`: lista 72 h calculada (3 L × 3 dias, 9 refeições por pessoa, animais, medicação, valores confirmados na fonte Denk Vooruit) + 3 lacunas + CTA; email opcional → tabela `leads` (migração nova) | 0,75 d |
| C6a | `/folder` secções 1–3 (People, Contacts, Plan A/B em texto livre), armazenamento local, "Section n/5" | 0,75 d |
| C6b | `/folder` secções 4–5 (Documents, House), autosave, sobrevive a reload e offline; teste de imports sem Supabase | 0,5 d |
| C7a | PDF v2: adaptador builder → PDF, páginas People, Contacts, Plan A/B; total de páginas dinâmico | 0,75 d |
| C7b | PDF v2: páginas 72 h supply, Documents, House + "Set up your phone's built-in emergency SOS" | 0,75 d |
| C8 | Fixture Jansen + script → 6 WebP em `public/mockup/`; mockup no hero | 0,5 d |
| C9 | `/preview` híbrido (página 1 real + 2–6 desfocadas) + copy + garantia + botão de checkout (29 €, `success_url=/success?session_id=…`) | 0,5 d |
| C10 | Backend: migrações `purchases`, `survey_answers`, `waitlist`; edge function `verify-purchase` (verifica sessão, grava, emite token assinado, envia email Resend só com recibo + link). As funções antigas ficam, só deixam de ser chamadas | 1 d |
| C11 | `/success` + `/unlock`: unlock verificado, PDF no browser, download/share/open, aviso de browser interno no `/start`, 2 perguntas do inquérito | 0,75 d |
| C12 | Analytics: helper `track()` com os 11 eventos + UTM pass-through; conversão Google Ads em `purchase` | 0,5 d |
| C13 | Landing: copy de `REUNIAO_01` §2 tal como está + FAQ rev. 2, ordem das secções, remover strings proibidas | 0,75 d |
| C14 | `/continuity` + waitlist + `/72-hour-kit-netherlands-english` | 0,5 d |
| C15 | Aceitação: teste e2e de rede (zero pedidos com campos do builder, alarga `e2e/stays-local.spec.ts`), Lighthouse mobile ≥ 80, compra end-to-end em modo teste Stripe | 0,5 d |

**Total ≈ 10 dias de desenvolvimento para 7 dias úteis (15–23 Dez).** Não cabe tudo. Recomendo esta ordem e, se escorregar, empurrar C14 (`/continuity` e página 72 h) para 28 Dez, porque só servem tráfego orgânico, que arranca nessa data.

### O que preciso de ti (fora do código)
- Resposta ao ponto 0.1 (hosting e projeto Supabase de produção).
- Criar o Price de 29 € no Stripe e pôr o ID no secret `STRIPE_PRICE_ID_PREMIUM` (modo teste primeiro).
- Domínio verificado no Resend + `RESEND_API_KEY` no projeto certo.
- Escolher Plausible ou GA4. Recomendo **Plausible** para os 11 eventos: não usa cookies, por isso dispensa banner de consentimento na UE. A conversão Google Ads precisa de gtag e, nos Países Baixos, de consentimento. Proposta: só carrega depois de "Accept" num banner mínimo (já previsto como necessário na decisão de 18 Nov do backlog).
- 30 min de teste em telemóveis reais no fim do C11.
