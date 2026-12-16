# Red Folder v2: plano de implementação

Data: 2026-12-16 · Base: `main` @ `d33f6b4` · Spec: `Red Folder v2 spec` (16 dez 2026)
Estado: **plano para aprovação. Nenhum código alterado, nenhum branch criado.**

Este plano aplica a spec com os 5 ajustes obrigatórios do Miguel, que prevalecem onde houver conflito:
multi-mercado intacto, alergias/medicação mantidas como opcionais, `postcode` opcional e só NL,
número de páginas dinâmico, e não tocar em `src/seo/` nem nas rotas SEO.

---

## 1. Mapa do código atual

| Peça | Onde | Notas |
|---|---|---|
| Questionário rápido (`/start`) | `src/funnel/householdCheck.ts` (`HOUSEHOLD_STEPS`), `src/funnel/pages/StartPage.tsx` | 6 perguntas: `country`, `adults`, `children`, `pets[]`, `medication`, `home`. Guardado em `localStorage` (`src/funnel/storage.ts`). |
| Construtor da pasta (`/folder`) | `src/funnel/folder.ts` (modelo + `parseFolder`), `src/funnel/folder/sections.tsx` (UI), `src/funnel/pages/FolderPage.tsx` | 5 secções: People, Contacts, Plans, Documents, House. Guardado em `localStorage` (`src/funnel/folderStorage.ts`). |
| Gerador de PDF | `src/funnel/pdf/redFolderPdf.ts` (1 285 linhas, uma função por página), `layout.ts` (primitivas, margens, cores), `content.ts` (textos fixos, regras), `lazy.ts` (import dinâmico) | **jsPDF 4.2.1**, desenho imperativo em mm. Fontes IBM Plex embutidas em base64 (`pdf/fonts/plex.ts`). Gerado no browser em `/success` (`success/DownloadPanel.tsx`). |
| Textos por mercado | `src/funnel/markets/{nl,uk,us}.ts` (tipo em `types.ts`) | Números oficiais, água, fontes, `kitItems`, `ventilation`, `alertSystem`, `pdfFormat` (A4/Letter), copy da landing. Palavras UK/US em `content.ts` (`WORDS`). |
| Copy do funil | `src/funnel/copy/en.ts`, `src/config/redFolder.ts` | Aqui vivem quase todas as menções a "8 pages". |
| Pré-visualização | `src/funnel/pages/PreviewPage.tsx`, `src/funnel/preview/{PageOne,IceCard}.tsx`, `public/mockup/**/page-N.webp` | Imagens estáticas das 8 páginas (geradas por `scripts/build-mockup.mjs`, que falha se o PDF não tiver 8 páginas). |
| Email de recibo | `supabase/functions/_shared/redFolder.ts` (`PRODUCT_NAME`, `NEXT_STEPS`) | `PRODUCT_NAME` é só texto do email e do registo `plan_name`; não é enviado ao Stripe como produto. |
| Testes | `src/funnel/pdf/redFolderPdf.test.ts` (fixtures Jansen NL, Hughes UK, Smith US), `e2e/*.spec.ts` | Vários testes afirmam "8 pages" literalmente. |

**Campos que já existem hoje** (responde à 1.ª questão em aberto da spec: a spec assume que não, mas já existem):

- `/start`: `home` = `apartment | house` → **é o `homeType` da spec; não é pergunta nova**.
- `/folder`: `homeAddress`, `people[].name`, `people[].dateOfBirth`, `people[].allergies`, `people[].medication`, `people[].bloodType`, `localContacts[3]`, `outOfAreaContact`, `plans.stay.meetingPoint` (≈ `meetingPointNear`), `plans.leave.meetingPoint` (≈ `meetingPointFar`), `plans.leave.destination`, `documents.*`, `house.{water,gas,fuseBox,notes}`.
- **Não existem**: `hasGas`, `hasCar`, `postcode`, `people[].needs`, `pets[]` com nome, `neighbours`, médico de família por pessoa.

---

## 2. Reprodução do PDF atual: 2 adultos, NL, sem animais, sem crianças

Gerado com `buildRedFolderPdf` (pasta vazia, `home: apartment`), nos 3 mercados, com extração de texto por página.

| ID | Confirmado? | Evidência no código atual |
|---|---|---|
| **P0-1** | **Sim** | `pageSeven()` filtra `people` por nome/alergias/medicação preenchidos; com nomes vazios só sobra a linha `Visitor / other`. |
| **P0-2** | **Sim** | `blockHead(c, "Household medical snapshot", "Red bar: a real allergy or medication")` é incondicional. |
| **P0-3** | **Sim, e é mais largo do que a spec diz** | Página 2: `penRows` com "Pet-friendly backup hotel / shelter" e "Childcare / school pickup" sempre. Página 3: papéis "Collects the children" e "Takes the pets" sempre. Página 8: "Wallet & school-bag ICE cards". **Extra:** aviso da porta tem sempre a caixa "All pets out"; página 6 diz "Additional house & pet notes"; página 7 diz "No pets at home"; FIRST 5 MINUTES diz "Account for everyone, and the pets". |
| **P0-4** | **Sim** | `runningHeader()` escreve `NN / 06` fixo; a página 1 não tem cabeçalho corrido. **Extra:** em continuação o total continua "/ 06" (ver abaixo). |
| **P0-5** | **Sim** | `iceCard()` imprime `c.household` ("Our household"), sempre 3 cartões, sem nome nem data de nascimento do portador. |
| **P0-6** | **Sim** | `shelterRules()` → "Low Power mode and Airplane mode. Switch on for 2 minutes every hour…". |

**Defeitos novos encontrados na reprodução (não estão na spec):**

- **N-1 · US Letter parte o documento em 9 páginas.** Com a mesma família vazia em `/us`, a secção 05 Documents transborda: a página 6 é "05 / 06 · DOCUMENTS (CONTINUED)" com cerca de 80% em branco. Isto já contradiz o "8 pages" da landing US e viola a regra "nenhuma página com mais de 1/3 em branco".
- **N-2 · O número de emergência vem de `check.country`, não do mercado.** Um visitante em `/us` que escolha "NL" no país recebe 112 com galões. É coerente com o país, mas deve passar a vir de uma só fonte no objeto de capacidades.
- **N-3 · "Gas shut-off" aparece em todos os mercados e páginas 6 e 7** mesmo sem gás (resolvido por `hasGas`).

Extração de texto: `/tmp` local; o script de fixtures A–D da Vaga 1 substitui-a de forma permanente.

---

## 3. Respostas às questões em aberto da spec

**Biblioteca e AcroForm.** O PDF é gerado com **jsPDF 4.2.1**, que **inclui o módulo AcroForm** (`TextField`, `CheckBox`) no próprio bundle: não é preciso trocar de biblioteca nem reescrever o gerador. Limitações a ter em conta: os campos AcroForm do jsPDF desenham a aparência com fontes PDF padrão (Helvetica), não com a IBM Plex embutida; e alguns visualizadores móveis (pré-visualização do iOS) não editam campos. Recomendação: AcroForm só nos campos não sensíveis e de texto curto, desenhados por cima da linha de escrita, de modo que a página impressa em branco fica igual à de hoje. Fica na Vaga 2.

**"8 pages" na app e nos materiais.**

App (Vaga 1 atualiza todas, exceto `src/seo/`):

| Ficheiro | O que diz |
|---|---|
| `src/funnel/markets/nl.ts`, `uk.ts`, `us.ts` | `landing.sub` e `subShort`: "8-page printable pack", "8 printable pages" |
| `src/funnel/copy/en.ts` | `LIVE.kit` "8-page kit", `LIVE.pagesTitle` "The 8 pages", `pagesReady` "of 8 pages", `bar` "/8 pages", `PREVIEW.pagesTitle` "Your 8 pages", `iceCaption` "One of your 3 ICE cards (page 8)", `DOWNLOAD.printTip` "Print all 8 pages. Pages 7 and 8…", passo da landing "8 pages that work…", `kit` "Inside the 8-page kit" |
| `src/config/redFolder.ts` | `RED_FOLDER_VALUE_STACK` "6-page Red Folder + 2 bonus", `RED_FOLDER_CONTENTS` (lista de 8) |
| `src/funnel/live/LivePanel.tsx` | barra de progresso `ready / 8` |
| `src/funnel/preview/IceCard.tsx` | `filledPages()` devolve 8 posições fixas |
| `src/funnel/landing/PageGallery.tsx`, `MockupStack.tsx` | comentários e galeria de 8 imagens |
| `src/pages/Terms.tsx` | "a printable PDF of 8 pages … the 6-page household folder … 3 ICE wallet cards" |
| `supabase/functions/_shared/redFolder.ts` | `PRODUCT_NAME` "The Red Folder · 8-page printable PDF", `NEXT_STEPS` "Print all 8 pages", "page 07", "the 3 ICE wallet cards" |
| `index.html` | `<meta name="description">` "an 8-page emergency pack" |
| `scripts/build-mockup.mjs` | falha se `pages.length !== 8` |
| `docs/PDF_DESIGN_SPEC.md` | "Exactly 8 pages" |
| Testes | `redFolderPdf.test.ts` ("eight pages"), `e2e/landing.spec.ts`, `e2e/preview.spec.ts`, `e2e/purchase.spec.ts`, `e2e/wizard-live.spec.ts` |

**Fora do âmbito desta thread (ajuste 5):** `src/seo/routes.ts:39` e `src/seo/head.ts:40` dizem "8-page". Ficam como estão e entram na nota de coordenação com `sprint/seo-content` (secção 7).

Banners em `/launch/banners/out/` (26 PNG, mais 3 galerias):

| Precisa de regeneração | Banners | Porquê |
|---|---|---|
| **Obrigatório (6)** | `nl-a4`, `uk-a4`, `us-a4`, cada um em 1080×1080 e 1200×628 | Título "10 minutes in. 8 pages out." e lista "01–06 / 07 / 08". |
| **Obrigatório (4)** | `uk-a2`, `us-a2`, nos 2 formatos | "Page 7 of your Red Folder": com Capa e "Start here", a folha do frigorífico deixa de ser a página 7. |
| **Recomendado (16)** | `a1`, `a3a`, `a3b` em todos os mercados e formatos | Não dizem "8 pages", mas usam recortes das páginas atuais. Os `a3a`/`a3b` (dirigidos a casais) mostram "Collects the children" e "Takes the pets", que é exatamente o P0-3. |
| Galerias | `_gallery-nl/uk/us.png` | Refazer depois dos PNG. |

Ficheiros de copy em `/launch/` com "8 pages": `03_BANNERS.md` (título do a4), `02_GOOGLE_ADS_KIT.md` (headline fixada "Printable 8-Page Kit" ×3 mercados, 3 descriptions "Printable 8-page kit"), `01_C13_LANDING_CRO_SPEC.md` (sub da landing). Os `assets/{nl,uk,us}/page-1..8.webp` dos banners são renders do PDF e têm de ser refeitos a partir da v2.

**Outras questões da spec que o código não responde** (decisão do Miguel, não bloqueiam a Vaga 1): revisão nativa do neerlandês, manutenção semestral do `regions.json`, e se os extras P3 mudam o preço (fora de âmbito: preço não se mexe).

---

## 4. Conflitos entre a spec, os ajustes e as regras do repositório

| Conflito | Decisão proposta |
|---|---|
| Spec: "nunca perguntar alergias/medicação". Código: já pergunta, opcional. | **Ajuste 2 prevalece:** mantém-se, opcional. Continua proibido pedir apólices, IBAN, passwords, PIN, códigos de alarme (já é assim). |
| Spec: `postcode` obrigatório. | **Ajuste 3 prevalece:** opcional, só NL, só na Vaga 2. |
| Spec: 4 perguntas obrigatórias novas. | Na prática são **2**: `homeType` já existe (`check.home`). Novas: `hasGas`, `hasCar`. |
| `docs/BOARD_DECISIONS.md` 3.1: "/start: exactly 6 questions" e o texto "We only ask for the country". | `hasGas` e `hasCar` passam a ser as perguntas 7 e 8 de `/start` (1 clique cada). **Precisa da tua aprovação explícita**, porque altera uma decisão do Board; atualizo a 3.1 no mesmo commit. Alternativa: pô-las no topo da secção House de `/folder` (zero fricção no `/start`, mas quem não abre a pasta não responde). Recomendo `/start`. |
| `CLAUDE.md`: "English only" até 2027-01-18. | As peças bilingues NL/EN (Vaga 2) só existem no PDF, não na UI, e só com `market === 'nl'`. Mesmo assim é uma exceção à regra: **precisa do teu OK** antes da Vaga 2. |
| Spec: "Prescription medication… (fonte Rijksoverheid)" e comida de bebé. | Verifiquei a página Rijksoverheid citada (modificada 2026-09-23): confirma **€70 por adulto e €30 por criança**, mas **não fala de medicação nem de comida de bebé**. A caixa de medicação já existe (`supplyList`, quando `medication`); a de bebé/fraldas já existe como item "*" nosso. Ficam marcadas como adição nossa (*), não como "official advice". |
| Spec: cartão ICE "exatamente 85,6 × 54 mm". | Hoje já é 54 × 85,6 (ID-1 na vertical), sem marcas de corte. Mantém-se vertical (cabem 3 por linha) e ganha marcas de corte. |
| `CLAUDE.md`: "One backlog task per branch". | Um branch `red-folder-v2` com um commit por bloco (abaixo), como a própria spec pede. Se preferires um PR por vaga, separo. |

---

## 5. Vaga 1: P0 + P1 ajustado

Branch `red-folder-v2` a partir de `main`. Um commit por bloco, `npm run verify` a passar em cada um.

### V1-0 · Fixtures A–D e script de verificação (primeiro, antes de qualquer fix)

- `src/funnel/pdf/fixtures/v2.ts`: A, B, C, D exatamente como na spec. Cada fixture corre nos 3 mercados (12 combinações).
- `scripts/red-folder-fixtures.mjs` (ou teste Vitest `redFolderV2.test.ts`): gera cada PDF, extrai texto por página com `textLog`, e verifica as regras. Os testes de P0 são escritos **antes** dos fixes e falham contra o código atual.
- Opção `--png` para renderizar as páginas (pdftoppm) e rever visualmente.

### V1-1 · `householdCapabilities` centralizado

Novo `src/funnel/capabilities.ts`, função pura:

```ts
interface HouseholdCapabilities {
  market: MarketId;            // 'nl' | 'uk' | 'us'
  people: number;              // adults + children
  adults: number; children: number;
  hasChildren: boolean;        // children > 0
  hasInfant: boolean;          // alguma data de nascimento < 2 anos (só se preenchida)
  hasPets: boolean;            // pets sem 'none'
  hasGas: boolean;             // check.hasGas; desconhecido → true (ver nota)
  hasCar: boolean;             // check.hasCar; desconhecido → true
  homeType: 'apartment' | 'house' | null;
  needsSupport: boolean;       // algum people[].needs ≠ none
  hasMedication: boolean;      // check.medication
}
```

- **Todas** as condições do PDF, de `/preview`, do painel live e de `supplyList` passam a ler daqui. Proibido `check.children > 0` espalhado.
- **Compatibilidade:** quem já pagou tem o `check` guardado sem `hasGas`/`hasCar`. Desconhecido → mostrar o bloco (mais seguro: sobra uma linha, nunca falta um corte de gás). `parseFolder`/`parseCheck` aceitam dados antigos sem erro.
- Mesmo objeto nos 3 mercados; só os campos `nl`-específicos (Vaga 2) olham para `market`.

### V1-2 · P0-1 a P0-6 (sem perguntas novas)

| ID | Ficheiros | Abordagem |
|---|---|---|
| P0-1 | `redFolderPdf.ts` (`pageSeven`) | Uma linha por pessoa do agregado (`people.length` = adultos + crianças), nome ou "Person N"; linhas vazias com traço para escrever; `Visitor / other` no fim. |
| P0-2 | idem | Legenda "Red bar…" só se `people.some(p => isAlert(p.allergies) \|\| isAlert(p.medication))`. A barra passa a ter também texto (ver P2 P&B). |
| P0-3 | `redFolderPdf.ts` páginas 2, 3, 6, 7, 8; `content.ts` | Todas as linhas de crianças/animais condicionadas a `hasChildren`/`hasPets`, incluindo os extras encontrados (aviso da porta "All pets out", "house & pet notes", "and the pets" no FIRST 5 MINUTES). Título dos cartões: "WALLET ICE CARDS" sem crianças, "WALLET & SCHOOL-BAG ICE CARDS" com crianças. |
| P0-4 | `redFolderPdf.ts` (`runningHeader`, `footers`) | Cabeçalhos escritos numa **segunda passagem** (como já é feito com os rodapés), depois de todas as páginas existirem: `NN / TT` pelo total real de páginas do núcleo, incluindo continuações. Bónus mantêm `BONUS n / m`. A página 01 ganha cabeçalho. |
| P0-5 | `redFolderPdf.ts` (`iceCard`, `pageEight`) | Um cartão por pessoa (nome + data de nascimento + alergias/medicação **dessa** pessoa). Sem nome: linha "NAME ________". Mínimo 3 cartões (os extras ficam em branco para visitantes/avós). Até 3 pessoas: 1 linha de cartões + aviso da porta na mesma página, como hoje. 4–6: 2 linhas e o aviso passa para página própria. |
| P0-6 | `content.ts` (`shelterRules`) | Texto da spec, com o canal do mercado: NL "…so NL-Alert still arrives", UK "…so Emergency Alerts still arrive", US "…so Wireless Emergency Alerts still arrive". Teste: nenhum PDF contém "Airplane mode". |
| N-1 | `redFolderPdf.ts` (`pageFive`), `layout.ts` | Em Letter, comprimir a tabela de documentos (linha 8,2 → 7,4 mm, que continua ≥ 7 mm de escrita) para caber numa página. Teste: Fixture A em `/us` sem continuação. |

### V1-3 · Perguntas novas: `hasGas`, `hasCar` (+ `homeType` já existente)

- `householdCheck.ts`: `hasGas: boolean | null`, `hasCar: boolean | null`; 2 passos `single` Sim/Não depois de `home`. Helpers: "Gas changes what you shut off and one of the scenario cards." / "A car adds a fuel and car-kit check and changes your ways out."
- Atualizar `toStepAnswers`, `applyAnswer`, `isCheckComplete`, `parseCheck`, testes de `householdCheck`, `e2e/start*.spec.ts`.
- Nenhum valor novo entra em URLs, `track()` ou logs (verificar que `track` só envia o número do passo, como hoje).

### V1-4 · Dados opcionais novos no construtor (`/folder`)

Todos opcionais, no bloco existente da pessoa ou da secção certa, com a frase da spec "Stays on this device. Leave anything blank and write it by hand after printing.":

- `people[].needs`: `none | mobility | hearing | vision` (multi). Alimenta "For responders" e `needsSupport`.
- `people[].gp`: nome e telefone do médico de família (spec 01). Opcional.
- `pets[]`: nome e espécie (a espécie vem do `/start`).
- `neighbours`: "Who we check on" e "Who checks on us", 2 nomes + telefone cada.
- Mantêm-se intactos: nomes, datas, **alergias, medicação**, tipo de sangue, contactos.
- `parseFolder` estende-se com os campos novos (valores ausentes → vazio). `docs/data-inventory.md`: confirmar que nada disto sai do browser (não muda o servidor).

### V1-5 · Estrutura nova: Capa + "Start here: 20 minutes" + núcleo + módulos + bónus

Ordem do PDF (todas as páginas existem só se aplicáveis):

1. **Capa** (nova, sem número): título, nome do agregado, morada (ou linha), número de emergência do mercado, "Created" e "Next review".
2. **Start here: 20 minutes** (nova, `00`): os 10 campos críticos por ordem com a página real onde estão (calculada pelo plano de páginas), e os 3 passos finais (imprimir 2× a folha do frigorífico, recortar os cartões ICE, marcar a revisão).
3. **Núcleo 01–06**, com as alterações P1 abaixo; continuações contam no total.
4. **Módulos condicionais** (página própria só se o conteúdo não couber no núcleo): Crianças (`hasChildren`), Animais (`hasPets`), Apoio e mobilidade (`needsSupport`). Carro e Gás são blocos dentro de 03/04/06, não páginas.
5. **Bónus**: folha do frigorífico, kit de recorte (1 ou 2 páginas conforme o número de cartões).

Fonte única do total: `planPages(capabilities, folder, market)` em `pdf/pagePlan.ts`, função pura que devolve a lista de páginas. Usada pelo PDF, por `/preview`, pelo painel live e pelo "Start here". Teste: para cada fixture × mercado, `planPages().length === doc.getNumberOfPages()`.

Totais esperados (a confirmar na implementação):

| Fixture | Páginas previstas |
|---|---|
| A · 2 adultos, apartamento, sem gás/carro/animais | 10 (capa, start, 6, 2 bónus) |
| B · 2 + 2 crianças, casa, gás, carro, cão | 12 (+ crianças, + animais) |
| C · 1 adulto com mobilidade, gás, gato | 12 (+ apoio, + animais) |
| D · 5 adultos, casa, tudo preenchido | 11 (+ 2.ª página do kit de recorte) |

### V1-6 · Conteúdo P1 por página (todos os mercados salvo indicação)

- **01 Household & medical:** tabela de medicação de 4 linhas por pessoa (Name, Dose, When, Where it is kept), pré-preenchida com o texto livre existente na 1.ª linha; "Allergies" e "Conditions" com 2 linhas; "Blood" passa a campo pequeno junto à data de nascimento; "For responders" reduz para 4 linhas pré-preenchidas a partir de `needs`; "GP / huisarts" por pessoa (NL), "GP" (UK), "Doctor" (US).
- **02 Contacts:** NL ganha bloco "Where official information comes from" (NL-Alert, emissora regional (linha), crisis.nl, sirene, noodsteunpunt do município (linha)) e a linha da sirene da spec. UK e US: o mesmo bloco com os canais do mercado já em `markets/*.ts` (UK Emergency Alerts, US WEA) — **só com fontes já citadas no repositório; nada inventado**.
- **03 Plans:** bloco "Neighbours"; "Blackout & shelter rules" → cartões de cenário (power cut, flood, gas smell só com `hasGas`, smoke/chemical, payments/internet down). Flood muda com `homeType`. Phone battery conforme P0-6. "Ways out" com nota do carro só com `hasCar`.
- **04 Supplies:** NL: "Cash in small notes and coins: €140 · official advice" (70 × adultos + 30 × crianças, fonte Rijksoverheid verificada). **UK e US: sem valor** (não há valor oficial; mantém-se a linha atual). Caixa "Warm clothing"; separação visual "Stay-home kit" vs "Grab in 2 minutes"; bebé/fraldas só com `hasInfant` (ou crianças sem datas), animais só com `hasPets`; carro (meio depósito, kit no carro) só com `hasCar`. Água inalterada: `perPersonPerDay × pessoas × 3`.
- **05 Documents:** "Car and life insurance" → "Life insurance" sem carro; "Driving licences" mantém-se (pode haver carta sem carro).
- **06 House & phone:** sem gás, a coluna passa a "Heating: how to switch off"; caixa "Emergency alerts are switched on" em iPhone e Android, com o nome do canal do mercado; registo de revisão de 2 para 6 linhas.
- **Bónus 1 (frigorífico):** P0-1, P0-2; "Gas shut-off" só com gás.
- **Bónus 2 (recorte):** P0-5; "All pets out" só com animais.

### V1-7 · Contagem de páginas na copy

- Landing (3 mercados), painel live, `/preview` e `/success`: deixam de dizer "8". Landing e SEO genérico: sem número ("a printable pack: your Red Folder, a fridge sheet, ICE cards…"). `/preview`: **total real dinâmico** do agregado via `planPages` ("Your 10 pages"). Painel live: "N of T pages".
- `src/pages/Terms.tsx`: "a printable PDF whose length depends on your household (A4, or US Letter…)" + lista do que contém. **Alteração dos termos: precisa do teu OK de texto** antes do merge.
- Email: `PRODUCT_NAME` → "The Red Folder · printable PDF"; `NEXT_STEPS` → "Print every page…", "Stick the fridge sheet on the fridge and cut out the ICE cards". Só texto; `npm run functions:check-locks` não muda (sem dependências novas). Precisa de deploy da função para valer; o deploy fica contigo.
- `index.html` (meta description): remover "8-page".
- `scripts/build-mockup.mjs`: aceitar o total do plano; regenerar `public/mockup/**` a partir das fixtures Jansen/Hughes/Smith v2. `PageGallery` mostra as páginas que existem.
- `docs/PDF_DESIGN_SPEC.md`: substituir "Exactly 8 pages" pela regra do plano de páginas.
- Testes e2e: trocar asserts de "8" pelo total do plano.

### Critérios de aceitação da Vaga 1

Todas as verificações da spec que se aplicam a P0/P1, em 4 fixtures × 3 mercados, mais:

- Fixture A: texto sem "children", "school", "pet", "gas shut-off" (todos os mercados).
- Frigorífico: uma linha por pessoa + "Visitor / other".
- `NN / TT` bate com o núcleo real; `planPages().length === getNumberOfPages()`.
- Cartões ICE ≥ pessoas.
- NL: B = €200, A = €140. UK/US: sem valor de dinheiro.
- Nenhum PDF contém "Airplane mode".
- Geração com rede desligada: teste Playwright com `context.setOffline(true)` em `/success` e `page.on('request')` a 0 pedidos durante a geração.
- Nenhuma página do núcleo com mais de 1/3 em branco (medido pelo `y` final de cada página no gerador) e nenhuma tabela cortada.
- `npm run verify` verde; testes antigos atualizados só onde o comportamento mudou de propósito (contagem de páginas), com a razão no commit.

---

## 6. Vaga 2: P2

Só começa depois de aprovares a Vaga 1 em `main`.

### V2-1 · Tipografia e impressão (3 mercados)

| Regra | Implementação |
|---|---|
| Etiquetas ≥ 8 pt | `caps()` passa de 6,4–7,5 pt para 8 pt mínimo; auditar todos os `size:` < 8 em `redFolderPdf.ts` (há 5,4–7,4 pt no cartão ICE, rodapé e notas). |
| Instruções ≥ 10 pt | Textos de instrução (cenários, FIRST 5 MINUTES, notas) de 8,4–9 pt para 10 pt. |
| Contraste 7:1 | `COLOR.ink2` (#52525B, ≈ 7,6:1) serve; `COLOR.quiet` (#71717A, ≈ 4,8:1) **não serve** → passa a `ink2`. Teste unitário que calcula o contraste de cada cor de texto contra branco. |
| 8 mm para escrita | `penLine` com espaçamento ≥ 8 mm (hoje 6,2–7,2 mm). É a regra que mais páginas acrescenta; o plano de páginas absorve-a. |
| 15 mm margem de furação | `MARGIN.left` já é 20 mm (≥ 15). Manter; documentar. |
| Cartão ICE 85,6 × 54 mm com marcas de corte | Dimensão exata (vertical), marcas de corte de 3 mm fora da linha tracejada. Teste: medir os retângulos no PDF. |
| Preto e branco | Toda a informação a vermelho ganha texto ou ícone: barra de alerta → prefixo "!" ou "ALERT"; número de emergência já é texto. Teste visual em escala de cinzentos. |
| AcroForm | Campos `TextField` nos campos não sensíveis vazios (nomes, contactos, pontos de encontro, cortes); nunca em alergias, medicação, documentos ou contas. Flag `fillable` para poder desligar. |

### V2-2 · Peças bilingues NL/EN (só `market === 'nl'`)

- `src/funnel/pdf/i18n/nl.ts`: todas as cadeias em neerlandês da spec, **literalmente**, cada uma com `needsNativeReview: true`. Nenhuma frase neerlandesa improvisada.
- Aplicação: aviso da porta (GEËVACUEERD / EVACUATED, caixas, frase), cabeçalho do frigorífico (VOOR HULPVERLENERS / FOR RESPONDERS), colunas do frigorífico e do ICE, "Contactpersoon bij nood / Call first". Neerlandês primeiro e maior.
- UK e US: inalterados (inglês).
- Teste: nenhuma cadeia NL aparece em PDFs UK/US; todas as cadeias NL usadas existem no ficheiro e têm a marca.
- Pré-requisito: o teu OK à exceção ao "English only" e quem faz a revisão nativa.

### V2-3 · `postcode` opcional + `regions.json` (só NL)

- Campo opcional "Postcode (4 digits)" na secção People/endereço de `/folder`, visível só em `/`. Validação `^\d{4}$`. Se a morada já tiver um código postal NL, sugere-o (cálculo local).
- `src/funnel/data/nl/regions.json`, empacotado no bundle (zero pedidos em execução): `postcode4 → veiligheidsregio`, e por região `regionUrl`, `calamiteitenzender: { name, frequencies[] }`, cada registo com `sourceUrl` e `checkedOn`. Registo sem fonte não entra.
- **FM:** quando a emissora regional tem vários transmissores, imprime o nome e "____ MHz" (ou a lista oficial de frequências por zona, se a fonte a der por zona); **nunca** escolher uma frequência por aproximação.
- Rodapé NL: "Local data checked: AAAA-MM".
- Postcode vazio ou desconhecido → exatamente o PDF de hoje para esses campos ("____ MHz").
- Entrega em 2 passos, como a spec pede: primeiro mostrar-te que regiões consegui verificar com fonte oficial, depois montar o ficheiro.
- Privacidade: o código postal fica em `localStorage` com o resto da pasta; não entra em URLs, `track()` nem logs. Atualizar o texto do passo de país ("We only ask for the country…") e `docs/data-inventory.md` no mesmo commit.

---

## 7. Coordenação com `sprint/seo-content`

- Não tocar em `src/seo/**` nem em rotas SEO (`src/config/routes.ts` só se for inevitável e sem mudar rotas). As duas menções "8-page" em `src/seo/routes.ts` e `src/seo/head.ts` ficam para a thread SEO.
- O branch `sprint/seo-content` **ainda não existe no remoto** (verificado hoje). Quando entrar em `main`, faço rebase de `red-folder-v2`.
- **Nota obrigatória:** depois de P0 (Vaga 1) e P2 (Vaga 2) entrarem em `main`, **regenerar os 2 printables gratuitos de `public/printables/`**, porque saem do mesmo gerador/layout. Aviso a thread SEO quando cada vaga entrar.

## 8. Adiado (P3, não implementar agora)

- Página de fotografias.
- Página "What changed".
- (Também P3, fora deste plano: simulacro anual e QR codes.)

## 9. Regras que valem para todas as vagas

- 100% client-side e offline. Zero pedidos de rede com respostas; nenhuma resposta em URLs, analytics ou logs.
- Não mexer em preços, Stripe, checkout, autenticação nem config de deploy. Só o texto do email muda (V1-7).
- Nunca inventar dados oficiais: o único valor oficial novo é €70/€30 (NL), verificado em rijksoverheid.nl a 2026-12-16.
- Sem push nem deploy sem a tua autorização.

## 10. O que preciso de ti antes de começar

1. OK ao plano da Vaga 1.
2. `hasGas` e `hasCar` em `/start` (perguntas 7 e 8), alterando a decisão 3.1 do Board. Ou no `/folder`.
3. OK ao novo texto dos Termos (mostro o texto exato no PR).
4. Para a Vaga 2: exceção ao "English only" para as peças NL do PDF, e quem faz a revisão nativa.
