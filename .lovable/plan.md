## Parte 1 — Tempo de preparo por zona de entrega

A tabela `delivery_zones` já tem o campo `est_minutes`. Falta apenas expor no UI.

- **`DeliveryZonesEditor.tsx`**: adicionar coluna "Tempo (min)" ao lado de "R$" para editar `est_minutes` por faixa.
- **Cálculo no checkout (`Cart.tsx`)**: quando `delivery_mode = "zones"`, usar `est_minutes` da zona escolhida em vez de `default_prep_minutes` da loja para `estimated_minutes` do pedido.
- **Preview**: incluir minutos no resumo das zonas.

## Parte 2 — Módulo de entregadores (Driver App)

### Banco de dados
- Novo enum `app_role` valor `'driver'`.
- Nova tabela `store_drivers` (vincula `user_id` ↔ `store_id`, com `name`, `phone`, `is_active`).
- Adicionar colunas em `orders`:
  - `driver_user_id uuid` (entregador atribuído)
  - `picked_up_at timestamptz` (momento em que coletou)
- Novo status no enum `order_status`: `'picked_up'` (entre `ready` e `on_the_way`).
- RLS:
  - Lojista gerencia seus drivers (CRUD em `store_drivers`).
  - Driver lê seus próprios vínculos.
  - Driver lê pedidos da loja com status `ready`, `picked_up`, `on_the_way` (disponíveis ou já dele).
  - Driver atualiza só pedidos onde `driver_user_id = auth.uid()` (campos: status, `picked_up_at`).

### Fluxo do pedido (Gestor)
```
pending → accepted → preparing → ready → picked_up (auto, pelo driver) → on_the_way (lojista confirma) → delivered
```
- Quando driver toca "Coletar", status vira `picked_up`, aparece no Gestor como "Coletado por <nome>".
- Lojista (ou driver) avança para `on_the_way`.
- Driver marca `delivered` ao finalizar.

### Telas / Rotas novas
- `/entregador/login` — login dedicado (email/senha + Google).
- `/entregador` — dashboard do driver:
  - Aba **Disponíveis**: pedidos `ready` sem `driver_user_id` da(s) loja(s) onde ele é driver. Botão "Coletar" → assume e marca `picked_up`.
  - Aba **Minhas rotas**: pedidos atribuídos a ele com status `picked_up` ou `on_the_way`. Botões "Saiu para entrega" e "Entregue".
  - Cada card mostra endereço, cliente, telefone (clicável `tel:`), valor, link para Google Maps.
- **Painel do lojista**: nova aba "Entregadores" em `StoreEditor.tsx` para cadastrar drivers (por email — convida user existente a virar driver da loja).
- **OrderManager**: badge "Coletado por X" quando `status = picked_up`; botão "Em rota" continua disponível; mostrar entregador no card.

### Arquivos novos / editados
**Novos:**
- `src/pages/DriverAuth.tsx`
- `src/pages/DriverDashboard.tsx`
- `src/components/store/DriversEditor.tsx`
- `src/hooks/useDriver.ts`

**Editados:**
- `src/App.tsx` (rotas)
- `src/components/store/DeliveryZonesEditor.tsx` (campo minutos)
- `src/pages/Cart.tsx` (estimativa por zona)
- `src/pages/StoreEditor.tsx` (aba Entregadores)
- `src/pages/OrderManager.tsx` (status picked_up + nome do driver)
- `src/types/store.ts` (novo status, novos campos)
- `src/hooks/useCustomerNotifications.ts` (notificar "coletado")

Confirma para eu seguir com a migration + implementação?