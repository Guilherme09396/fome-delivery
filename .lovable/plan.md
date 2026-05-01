# Plano de melhorias — Fome Delivery

Vou atacar 8 frentes. Ordem pensada para entregar valor cedo e reduzir risco.

## 1. Editor de cardápio (StoreEditor → aba Cardápio)

**Problema:** botões parando de funcionar, categorias recolhidas por padrão, layout pouco usual.

- Categorias **expandidas por padrão**; estado de colapso por categoria persiste em `localStorage` por loja (`menu-collapsed:<storeId>`).
- Garantir que **todos os botões do header da categoria** funcionem: expandir/recolher, renomear inline, pausar, agendar (schedule), reordenar (↑/↓), excluir, "+ Adicionar item".
- Linha do item: foto, nome, preço, badges (Pausado / Indisponível / Promo / Popular / Agendado), e ações inline funcionando: editar (abre painel lateral), pausar, duplicar, excluir, mover entre categorias.
- "Adicionar combo/categoria" no topo, sempre visível e funcional.
- Painel lateral (Sheet) para edição completa do item: descrição, imagens, preço/promo, agenda, complementos.

## 2. Complementos reutilizáveis (biblioteca)

**Problema:** hoje cada item tem grupos próprios. Você quer criar "Escolha sua carne" uma vez e reaproveitar em x-tudo, x-frango etc.

Mudança de schema:
- Nova tabela `modifier_group_templates` (nome, min/max, is_required, store_id) e `modifier_templates` (nome, price_delta, group_template_id).
- Tabela `modifier_groups` ganha coluna opcional `template_id` para indicar de qual template foi clonada (sem vínculo rígido — clone independente após cópia, pra dono editar livre).
- RLS: dono da loja gerencia; público lê.

UI:
- Nova aba/seção "**Biblioteca de complementos**" dentro do editor da loja.
- No editor de item: botão "**Importar complemento existente**" → modal lista templates da loja + grupos de outros itens, ao escolher faz **clone** das linhas (group + modifiers) já vinculado ao item atual.
- Em ModifiersEditor, novo botão "Salvar como template" no grupo.

## 3. Mapa do cliente — precisão real

**Problema:** localização errada e às vezes muito imprecisa.

- No checkout (Cart): quando o CEP é preenchido + número, **forçar geocoding por `CEP, número, cidade/UF`** (Nominatim com `addressdetails=1` e `countrycodes=br`) e validar — se resultado não bater com o CEP buscado no ViaCEP, fazer fallback para `rua, número, bairro, cidade/UF`.
- Salvar `geocode_lat/lng` (já existe) e adicionar `geocode_accuracy` (text: "rooftop" | "street" | "centroid") pra exibir aviso no gestor quando for impreciso.
- Geocodificar em background **antes** do submit do pedido, com timeout 4s; se falhar, segue sem coords.
- AddressMap: aumentar zoom (`delta` 0.0025 ≈ ~250m) quando coords vierem do checkout. Mostrar selo "Endereço aproximado" quando `accuracy != rooftop`.

## 4. Gestor de pedidos — busca e visual premium

**Problema:** sem busca, visual fraco.

- **Barra de busca** no topo do Kanban: filtra por nome do cliente, telefone, código `#XXXX`, bairro (extraído de `delivery_address`), rua. Debounce 200ms.
- **Filtros rápidos** (chips): "Hoje", "Atrasados", "Sem aceitar", "Pix pendente", método de pagamento.
- Cards do Kanban repaginados:
  - Header: `#CÓDIGO` grande, tempo decorrido em destaque (verde < 15min, âmbar 15-30, vermelho > 30).
  - Corpo: nome + bairro extraído, total em destaque, ícones de pagamento e itens (qtd).
  - Badges: "Novo", "Atrasado", "Mensagem nova" (já existe), "Sem geo".
  - Hover: sombra + borda accent. Layout em **glass card** (bg-card/60 + backdrop-blur).
- Coluna com header sticky, contador de pedidos e soma do dia.

## 5. Visualização "Expedição" (rotas por bairro)

Nova aba ao lado do Kanban: **Kanban | Expedição**.

- Agrupa pedidos com status `ready` ou `on_the_way` por **bairro** (extraído do endereço) ou, quando há `geocode_lat/lng`, por **cluster geográfico** (algoritmo simples: agrupa pedidos a < 1.5km um do outro usando haversine).
- Cada cluster mostra: bairros incluídos, nº de pedidos, distância total estimada, lista compacta dos pedidos.
- Botão "Ver no mapa" abre todos os pontos do cluster numa view OSM com marcadores numerados (ordem sugerida = vizinho mais próximo a partir da loja).
- Botão "Marcar todos como saiu pra entrega" no cluster.

## 6. Avaliações sob demanda no Restaurant

**Problema:** `<StoreReviews />` aparece no fim da página. Você quer só ao clicar nas estrelas do header.

- Remove `<StoreReviews />` do bottom da `Restaurant.tsx`.
- O bloco com a nota média no topo vira **botão**: ao clicar, abre um **Dialog** (modal) ocupando ~80vh com a lista de avaliações scrollável. Em mobile, vira drawer full-screen.
- Botão tem aria-label e foco visível.

## 7. Responsividade — auditoria geral

Foco em 360px (galaxy s) e 390px (iphone) e tablet 768.

- **Cart.tsx mobile:** grid CEP+número quebra em 2 linhas; inputs `text-base` (evita zoom iOS); botão "Buscar" full-width abaixo do CEP em < 380px; espaçamentos com `safe-area-inset-bottom` no rodapé fixo.
- **OrderManager:** Kanban com scroll horizontal em mobile (`overflow-x-auto snap-x`), colunas com `min-w-[85vw]`.
- **StoreEditor:** abas viram dropdown em < 480px; ações inline da categoria viram menu (...) compactado.
- **MyOrders, OrderTracking, Restaurant:** revisar paddings, garantir `text-balance` em títulos longos, headers sticky com altura adaptativa.

## 8. Escalabilidade

- Índices SQL: `orders(store_id, status, created_at desc)`, `chat_messages(order_id, created_at)`, `menu_items(store_id, category_id, position)`.
- Paginação em `useStoreOrders`: cap em 200 pedidos hoje + load-more para histórico.
- Realtime: já filtrado por `store_id` (ok).
- Lazy-loading de `AddressMap` (já é toggle), `StoreReviews` (agora dentro de Dialog → carrega só ao abrir).
- Memoização em listas pesadas do Kanban e cardápio.

## Mudanças de banco (resumo)

```sql
-- 1. precisão geo
alter table orders add column if not exists geocode_accuracy text;

-- 2. biblioteca de complementos
create table modifier_group_templates (
  id uuid pk, store_id uuid, name text, min_select int, max_select int,
  is_required bool, position int, timestamps);
create table modifier_templates (
  id uuid pk, group_template_id uuid, store_id uuid,
  name text, price_delta numeric, position int, timestamps);
alter table modifier_groups add column if not exists template_id uuid;

-- RLS: owners manage / public reads (espelhando modifier_groups)

-- 3. índices de performance
create index if not exists idx_orders_store_status_created on orders(store_id, status, created_at desc);
create index if not exists idx_chat_order_created on chat_messages(order_id, created_at);
create index if not exists idx_menu_items_store_cat_pos on menu_items(store_id, category_id, position);
```

## Arquivos previstos

**Criar:**
- `src/components/store/MenuCategoryRow.tsx` (linha de categoria com todas as ações)
- `src/components/store/MenuItemRow.tsx`
- `src/components/store/ItemEditorSheet.tsx` (painel lateral)
- `src/components/store/ModifierLibraryDialog.tsx` (importar template)
- `src/components/store/ModifierTemplatesTab.tsx` (gerenciar biblioteca)
- `src/components/delivery/StoreReviewsDialog.tsx`
- `src/components/store/OrderSearchBar.tsx`
- `src/components/store/OrderCard.tsx` (premium)
- `src/components/store/ExpeditionView.tsx`
- `src/lib/clusterOrders.ts` (haversine + greedy nearest neighbor)
- `src/lib/extractNeighborhood.ts`
- 1 migração SQL

**Editar:**
- `src/pages/StoreEditor.tsx` (cardápio repaginado, persist colapso, biblioteca)
- `src/pages/OrderManager.tsx` (busca, abas Kanban/Expedição, cards novos)
- `src/pages/Restaurant.tsx` (estrelas → modal, sem reviews no fim)
- `src/pages/Cart.tsx` (CEP responsivo, geocoding com precisão)
- `src/components/delivery/AddressMap.tsx` (zoom + selo de precisão)
- `src/lib/geocoding.ts` (variante CEP-priorizada)
- `src/hooks/useOrders.ts` (paginação)

## Detalhes técnicos

- Extrator de bairro: regex pragmático `, ([^,]+),` aplicado em endereço normalizado (após "número,") + cache em Map por endereço.
- Cluster: greedy — começa pelo pedido mais próximo da loja, agrupa todos < 1.5km, repete. Sem libs externas.
- Sheet de edição de item usa Radix Dialog em mobile, side="right" em desktop.
- Persist colapso: `localStorage` JSON `{ [catId]: true }`.
- Templates: ao importar, faz INSERT em `modifier_groups` + `modifiers` clonando dados, sem manter ref viva (edição independente). Botão "Atualizar template a partir deste grupo" disponível pro dono.

## Fora do escopo

- Push real (Web Push API com VAPID/edge function) — só notificações in-page já existem.
- Roteirização real com Google/Mapbox — usaremos OSM + cálculo simples.
- App nativo / PWA installable — fora do pedido.

Posso começar?