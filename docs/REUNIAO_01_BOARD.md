# Am-I-Ready — Reunião #1 do Board
**Data:** 15 dez 2026 · **Tema:** Cirurgia ao produto e ao funil · **Sprint:** 14 dias / 150 €

Participantes: Estratega de Produto (EP) · CRO & Copy (CRO) · Operador de Aquisição (OA)

---

## 0. Diagnóstico (o que vimos no site ao vivo, hoje)

Auditámos `am-i-ready.com`, `/pricing` e `/tools/risk`. Factos, não opiniões:

| # | Problema observado | Impacto |
|---|---|---|
| D1 | O CTA principal "Create my Safe Toolkit" leva diretamente a `/pricing` (paywall de 49 €) sem o visitante ter feito nada. | Paywall frio. Quem chega por pesquisa não tem razão nenhuma para pagar ainda. |
| D2 | Dois CTAs no hero com o mesmo peso ("Create my Safe Toolkit" + "Set up Panic Button"). | Divide a atenção, e o Panic Button é a funcionalidade com mais risco de falhar. |
| D3 | O "3-minute Risk Check" tem **14 passos** e começa a pedir país, cidade e código postal. | A promessa é quebrada logo no ecrã 1. Abandono garantido. |
| D4 | Rótulo duplicado "Postal code (optional)(optional)". | Sinal de template descuidado e corrói a confiança num produto que pede dados sensíveis. |
| D5 | Navegação em PT ("Preparação", "Entrar", "Desbloquear Premium") com o corpo em EN. | Parece inacabado. |
| D6 | O site vende 7–9 coisas: Risk Check, Plan A/B, Checklist, Red Folder, Vault, Panic Button, Safe Triggers, "consult experts", Backup & cloud sync, AI exit routes, Supplies Planner, Library. | Ninguém consegue repetir numa frase o que compra. |
| D7 | "Join thousands of households", "complete peace of mind", "Find Out Before It's Too Late", "Life can change in an instant". | É slop ou alarmismo. Se "thousands" não for verificável, é risco legal e de credibilidade. |
| D8 | O texto do pricing diz "End-to-end encrypted" e "Encrypted cloud sync" ao mesmo tempo que "Works offline". | São três promessas técnicas que têm de ser verdade a 100%. Se uma falhar, o produto perde a confiança do comprador. |
| D9 | Não existe nenhuma imagem do entregável (o PDF). | O comprador paga 49 € às cegas. |

**Veredicto unânime:** o problema não é o preço. Pedimos 49 € a um desconhecido antes de lhe dar qualquer valor, para um produto que não se consegue descrever numa frase.

---

## 1. Matriz de Amputação

### Produto nuclear da v1.1 (uma frase)
> **The Red Folder: o plano de emergência da tua casa num PDF de 6 páginas, preenchido em 10 minutos, pronto a imprimir e a pôr junto ao kit de 72 horas.**

O que contém o PDF (tudo isto já existe em módulos atuais e só é reagrupado):
1. Agregado familiar: nomes, datas de nascimento, alergias, medicação, grupo sanguíneo
2. Contactos de emergência + contacto fora da região
3. Plano A (ficar em casa) / Plano B (sair): ponto de encontro e destino, em texto
4. Checklist do kit de 72 h ajustada ao agregado (litros de água, refeições, medicação, animais)
5. Lista de documentos: onde estão os originais e o que levar em cópia
6. Instruções da casa: onde fica o quadro elétrico, a torneira de segurança da água e do gás

### Matriz

| Módulo atual | Decisão | Como | Porquê |
|---|---|---|---|
| Risk Check (14 passos) | **MANTER, cortado para 6 perguntas** | Esconder 8 passos por feature flag | É o íman de entrada e alimenta o PDF |
| Checklist / Supplies Planner | **MANTER, fundir no Red Folder** (secção 4) | Remover a entrada separada do menu | É o que as pessoas procuram no Google ("72 hour kit list") |
| Plan A & Plan B | **MANTER como campos de texto** dentro do Red Folder | Esconder "AI-assisted exit routes" | A IA não é necessária e é uma superfície de bugs |
| Red Folder PDF | **NÚCLEO** | É o produto | É o único entregável tangível e mostrável |
| Encrypted Vault (upload de documentos) | **ESCONDER** | Feature flag `vault=false` | Upload + encriptação = máxima responsabilidade com mínimo valor no teste. O Red Folder guarda *onde estão* os documentos, não os ficheiros |
| Panic Button | **ESCONDER** | Remover do hero, do menu e do pricing | Uma funcionalidade de segurança que falha uma vez destrói a marca. Não se vende numa v1.1 com bugs |
| Safe Triggers & "consult experts" | **REMOVER da interface** | Flag + remover copy | É uma promessa de serviço que não conseguem cumprir com escala |
| Backup & Restore / cloud sync | **ESCONDER** | Flag | Contradiz o "offline-first" e é mais uma superfície de bugs |
| Library | **ESCONDER do menu** (manter as URLs para SEO) | Remover da navegação | É ruído no funil |
| Seletor de idioma | **Forçar EN** na v1.1 | Esconder o seletor | Corrige o D5. Uma língua, um mercado (ver secção 4) |
| Conta / login | **Não obrigatório antes da compra** | O email é recolhido no Stripe | Menos um passo |

**Regra do EP:** tudo o que é escondido fica no código atrás de uma flag e não é apagado. A v1.1 é uma subtração, não uma refatoração.

---

## 2. Novo Posicionamento & Copy da Landing Page

**Posicionamento:** não vendemos "preparação". Vendemos **o pedaço do kit de 72 h que não se compra numa loja**: a informação. Água e lanternas compram-se no supermercado. Saber onde estão os passaportes, que medicação a avó toma e onde a família se encontra sem rede de telemóvel é trabalho de papel que ninguém faz. Nós fazemo-lo em 10 minutos.

**Âncoras concretas (verificáveis):**
- Em novembro de 2025 o governo neerlandês enviou a todos os lares o folheto "Prepare for an emergency situation" com a recomendação de 72 h de autossuficiência ([NL Times](https://nltimes.nl/2025/11/18/dutch-households-receive-manual-surviving-first-72-hours-national-emergency), [Denk Vooruit EN](https://english.denkvooruit.nl/information-booklet)).
- Em março de 2025 a Comissão Europeia pediu aos cidadãos que tenham 72 h de mantimentos ([Euronews](https://www.euronews.com/2025/03/26/brussels-ask-eu-citizens-to-put-together-a-72-hour-emergency-kit-to-face-crises), [Comissão Europeia](https://commission.europa.eu/topics/preparedness_en)).
- O apagão ibérico de 28 de abril de 2025 (usar só como exemplo de "isto acontece", sem dramatizar).

**Regra do CRO:** zero adjetivos de medo. Tom: um vizinho competente, não um bunker.

### Estrutura e copy (EN, pronta a colar)

**HERO**
- Eyebrow: `The 72-hour kit covers water and food. This covers everything else.`
- H1: `Your household's emergency plan, on paper, in 10 minutes.`
- Sub: `Answer a few questions about your household. Get a printable Red Folder: contacts, medication, documents, meeting points and a 72-hour supply list sized for your family. Works offline. Nothing leaves your device.`
- CTA primário: `Start my Red Folder — free to fill`
- Microcopy sob o CTA: `You only pay (€29, once) when you download the final PDF.`
- Visual: mockup do PDF de 6 páginas (capa vermelha + página 2 com dados de exemplo "The Jansen family"). **Substitui a foto da despensa/mochila.**

**PROBLEMA (sem alarmismo)**
- H2: `The government told you to prepare for 72 hours. It didn't tell you where to write things down.`
- 3 bullets:
  - `When the power or mobile network is down, your contacts live in a phone that's dead.`
  - `In a hurry, nobody remembers which medication, which dose, or where the passports are.`
  - `Official booklets give you a list. They don't fill it in for your family.`

**COMO FUNCIONA (3 passos)**
1. `Tell us who lives with you` — `Adults, kids, pets, medication, type of home. 2 minutes.`
2. `Fill in your Red Folder` — `Contacts, meeting points, where your documents are. We pre-fill the 72-hour supply list for your household size.`
3. `Print it. Put it with your kit.` — `A 6-page PDF that works without power, internet or a charged phone.`

**PROVA VISUAL DO ENTREGÁVEL**
- H2: `This is what you get`
- Galeria das 6 páginas (dados fictícios) com uma legenda por página:
  - `Page 1 — Who's in the house` · `Page 2 — Who to call (and the out-of-area contact)` · `Page 3 — Plan A: stay. Plan B: leave.` · `Page 4 — Your 72-hour supply list, calculated` · `Page 5 — Where the documents are` · `Page 6 — House instructions: water, gas, fuse box`
- Linha de confiança: `Based on the Dutch government's 72-hour guidance and the EU Preparedness Union Strategy.` (com links)

**PREÇO (bloco único)**
- `€29, once. No subscription, no account.`
- `Fill it in for free. Pay only when you download the clean PDF. 14-day refund, no questions.`
- CTA: `Start my Red Folder`

**FAQ (6, curtas)**
1. `Is this the same as the government booklet?` → `No. The booklet tells you what to prepare. The Red Folder is your family's filled-in version: names, doses, numbers, meeting points.`
2. `Where is my data stored?` → `On your device only, until you download the PDF. We don't upload your answers.` *(confirmar com o código antes de publicar; se não for verdade, reescrever)*
3. `Do I need an account?` → `No. You get the PDF by download and by email after payment.`
4. `Can I update it later?` → `Yes. Your answers stay on this device; edit and re-download any time.`
5. `Is it really €29 once?` → `Yes. One payment, no renewal.`
6. `What if it's not useful?` → `Email us within 14 days and we refund you.`

**CTA FINAL**
- H2: `10 minutes now, or 10 phone calls when the network is down.`
- Botão: `Start my Red Folder — free to fill`

**Cortar da página atual:** "Preparedness made simple", "Find Out Before It's Too Late", "Life can change in an instant", "peace of mind", "Join thousands of households" (a menos que haja ≥1000 utilizadores comprovados), "Plan. Secure. Act.", "global instability", todos os blocos do Panic Button e do Vault.

---

## 3. Arquitetura do Funil & Preço

### Decisão de fluxo: "preenche grátis, paga para descarregar"
O Board rejeitou a sequência "check → preview → paywall" e escolheu pôr o paywall **depois do preenchimento**. Razão: quem gastou 10 minutos a escrever os dados da família investiu. Pagar 29 € para levar o resultado é uma decisão pequena. Pagar antes de ver é uma decisão grande.

```
[Landing]  CTA único "Start my Red Folder"
   │
   ▼
[Passo 1 — Household check, 6 perguntas, 1 por ecrã, barra de progresso "1/6"]
   país · nº adultos · nº crianças · animais · alguém depende de medicação/equipamento elétrico · tipo de casa (apartamento/moradia)
   │   evento: check_started / check_completed
   ▼
[Passo 2 — Resultado imediato, GRÁTIS e útil]
   "For 2 adults, 1 child and a dog you need: 21 L water, 9 meals… (lista)"
   + 3 lacunas: "No out-of-area contact", "No meeting point", "Medication list missing"
   CTA: "Fill in your Red Folder (10 min)"
   │   (opcional: "Email me this supply list" → captura de email para recuperação)
   ▼
[Passo 3 — Builder do Red Folder, 5 secções, guarda localmente]
   │   evento: builder_section_completed (1..5)
   ▼
[Passo 4 — Preview]
   Página 1 renderizada com os dados reais + páginas 2–6 com blur e marca d'água "PREVIEW"
   "Your Red Folder is ready. €29 to download the clean PDF."
   │   evento: preview_viewed
   ▼
[Stripe Checkout (Payment Link / Checkout Session), 29 €, email obrigatório]
   │   evento: checkout_started
   ▼
[Success → unlock local → download PDF + email com o PDF anexado]
       evento: purchase (valor 29)
```

**Nota sobre a restrição "zero features":** o preview com blur e o desbloqueio pós-pagamento usam o gerador de PDF que já existe com uma marca d'água. O Board classifica isto como alteração de funil, não como funcionalidade nova, com um limite de 1 dia de trabalho. Se levar mais do que isso, o fallback é mostrar o preview como uma imagem estática genérica e manter o resto do fluxo igual.

### Preço: **29 € one-time** (decisão)
- **Porque não 49 €:** o concorrente direto é um folheto gratuito do governo e uma folha de Excel. Com tráfego frio, uma marca desconhecida e nenhuma prova social, 49 € exige confiança que ainda não temos.
- **Porque não 39 €:** com cerca de 150–300 visitantes pagos em 14 dias não há volume estatístico para separar 29 de 39 €. Escolhemos o preço que maximiza o sinal (número de compras), não a margem.
- **Porque não híbrido com renovação anual:** "alertas e atualizações" é uma funcionalidade nova e viola a restrição. Fica para depois da validação.
- **Matemática da meta:** 500 €/mês ÷ 29 € ≈ **18 vendas/mês**, cerca de 4–5 por semana.
- **Regra de subida:** se a taxa landing→compra for ≥ 3 % na semana 1, a semana 2 corre a 39 €. Se a taxa se mantiver ≥ 2,5 %, 39 € passa a ser o preço base.

---

## 4. Plano de Teste de Aquisição (14 dias / 150 €)

**Decisão de mercado (OA):** **Países Baixos, em inglês, para expats.** Há três razões:
1. Todos os lares receberam o folheto das 72 h em novembro de 2025, por isso a intenção está ativa.
2. Os residentes internacionais recebem-no em neerlandês e procuram a versão em inglês. O próprio governo publica uma versão EN ([english.denkvooruit.nl](https://english.denkvooruit.nl/information-booklet)), o que mostra que essa procura existe. Validar o volume no Keyword Planner antes de ligar os ads; não temos números próprios.
3. O site já está em inglês, por isso não é preciso traduzir nada.

### Ângulo 1: Google Search, NL, inglês (100 €)
- Campanha só Search, localização NL, idioma EN, sem Display, sem Performance Max.
- Grupos de anúncios:
  - **A. 72h kit:** `"72 hour emergency kit netherlands"`, `"emergency kit list netherlands"`, `"noodpakket english"`, `"denk vooruit english"`
  - **B. Documentos:** `"emergency document checklist"`, `"family emergency plan template"`, `"grab and go binder"`
- Correspondência de frase e exata, CPC máximo de 0,60 €, cerca de 7 €/dia.
- Anúncio: `Your 72-Hour Plan, Filled In | Printable Red Folder in 10 Min | Free to Fill, €29 to Download`
- Landing com UTM e eventos GA4/Plausible para os 6 eventos do funil.

### Ângulo 2: Comunidades expat NL (0 €, só tempo)
- r/Netherlands, r/Amsterdam, r/eindhoven, grupos de Facebook "Expats in [cidade]", Slack/Discord de expats.
- **Formato:** post útil e não promocional: "I turned the Dutch government's 72-hour booklet into an English checklist (free)" com o **resultado grátis do Passo 2** como valor e o link no fim. Respeitar as regras de cada grupo e pedir autorização aos moderadores quando a regra o exigir.
- Meta: 5 posts em 14 dias, UTM por comunidade.

### Ângulo 3: Retargeting barato + pesquisa de "documentos" fora de NL (50 €)
- 30 €: Google Search em IE e BE (EN) com o grupo B (documentos), que é a intenção universal e testa se a oferta sobrevive sem a âncora NL.
- 20 €: reserva para duplicar o grupo de anúncios vencedor na semana 2.

### Métricas e regras de corte
Honestidade primeiro: **150 € não provam 500 €/mês.** Com CPC de 0,40–0,80 € compram 190–375 cliques. O que 150 € provam é **a taxa de conversão**, que depois se extrapola.

| Métrica | Dia 7: corrigir se… | Dia 14: AVANÇAR | Dia 14: MATAR / pivotar |
|---|---|---|---|
| CTR do anúncio | < 3 % → reescrever o anúncio | ≥ 4 % | — |
| Landing → check_started | < 25 % → hero/CTA falharam | ≥ 35 % | < 15 % |
| check_completed → builder (secção 1) | < 40 % | ≥ 50 % | — |
| preview_viewed → purchase | < 5 % → preço/preview | ≥ 10 % | < 3 % |
| **Landing → purchase** | — | **≥ 2 %** | **< 0,7 %** com ≥ 300 visitantes |
| CAC pago | — | ≤ 29 € | > 75 € |
| Compras totais (pago + orgânico) | — | **≥ 6** | **≤ 1** |

- **AVANÇAR (migração técnica autorizada):** landing→compra ≥ 2 % E CAC ≤ preço. Isso implica que cerca de 900 visitantes/mês geram 500 €, o que é alcançável com SEO e ads.
- **ITERAR mais um sprint de 14 dias (sem migrar):** entre os dois limiares. Mudar uma variável de cada vez (preço ou hero), nunca as duas.
- **MATAR / pivotar:** < 0,7 % com ≥ 300 visitantes, ou ≤ 1 compra. O mercado está a dizer que o folheto gratuito chega. A alternativa a testar seria B2B (empresas/escolas), não mais funcionalidades.

---

## 5. Especificação técnica
Ver `BOARD_DECISIONS.md` (ficheiro separado, pronto a colar no repositório).

---

## Votação
- EP: aprova. A amputação é a decisão mais importante e o preço é secundário.
- CRO: aprova, com uma condição: o mockup do PDF tem de estar na página antes de gastar 1 € em ads.
- OA: aprova. Não liga os ads antes de os 6 eventos do funil estarem a disparar e verificados.
