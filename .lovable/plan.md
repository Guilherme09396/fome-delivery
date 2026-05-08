## 1. Login do entregador por telefone (sem e-mail)

- Trocar `/entregador/login` para campos **Telefone + Senha** (4–6 dígitos, simples).
- Usar `signInWithPassword` por trás dos panos com um e-mail sintético derivado do telefone: `<digits>@driver.fome.local`. O entregador nunca vê isso.
- O cadastro de entregador na loja (`DriversEditor`) passa a pedir **Nome + Telefone + Senha** (sem e-mail). A edge function `link-driver` cria o usuário (admin API) com o e-mail sintético + senha definida pela loja, e vincula em `store_drivers`.
- Fluxo: lojista cadastra → entrega telefone+senha pro motoboy → motoboy entra em `/entregador/login` digitando os dois.
- Remover botão "criar conta" da tela de entregador (só lojista cria).

## 2. Sincronização do fluxo (Gestor ↔ Cliente ↔ Entregador)

Garantir que TODOS os lados ouçam o mesmo realtime:

- **`OrderTracking` (cliente)**: já escuta `orders` por id. Adicionar os status `picked_up` e mostrar timeline correta:
  ```
  Aceito → Preparando → Pronto → Coletado pelo entregador → Saiu para entrega → Entregue
  ```
- **`useCustomerNotifications`**: incluir mensagens para `picked_up` ("Entregador coletou seu pedido") e garantir que `on_the_way` dispare notificação "saiu para entrega" sempre.
- **OrderManager (gestor)**: quando driver marca `on_the_way` direto, o card já reflete. Verificar que o botão "Saiu para entrega" persiste corretamente e que `picked_up_at` continua intacto.
- **Bug "saiu pra entrega não atualiza pro cliente"**: revisar `OrderTracking.tsx` — provavelmente o subscribe não está sendo refeito após o status mudar de `picked_up`. Vou usar `event: "UPDATE"` em `postgres_changes` filtrando por `id=eq.<orderId>` e re-fetch ao receber qualquer mudança.

## 3. Entregador pode desistir do pedido

- No `DriverDashboard`, aba "Minhas rotas", quando status = `picked_up` (ainda não saiu), exibir botão **"Desistir"**.
- Ação: `update orders set status='ready', driver_user_id=null, picked_up_at=null where id=? and driver_user_id=auth.uid()`.
- RLS já permite (`driver updates assigned orders`). O pedido volta para "Disponíveis" para outro entregador.
- Após `on_the_way` não pode mais desistir (já em rota).

## 4. "Abrir no Maps" usa endereço, não geolocalização

- Trocar links no `DriverDashboard` de `https://www.google.com/maps/dir/?api=1&destination=<lat>,<lng>` para `?api=1&destination=<encodeURIComponent(address)>`.
- Mantém `complement` concatenado quando útil.

## 5. Relatórios por entregador

- Em `Reports.tsx`, adicionar nova seção **"Entregadores"**:
  - Lista todos `store_drivers` da loja.
  - Para cada um: total de entregas (`status=delivered`), faturamento total, ticket médio, tempo médio de entrega (`delivered_at - picked_up_at`).
  - Filtro por período (reusa o existente).
- Query: `from('orders').select(...).eq('store_id', storeId).eq('status','delivered').not('driver_user_id','is',null)` agrupado em JS.

## 6. Chat cliente ↔ entregador

Atualmente `chat_messages.sender` é enum com `customer` e `store`. Vou adicionar valor `driver`.

- **Migration**: `ALTER TYPE chat_sender ADD VALUE 'driver';`
- **RLS** em `chat_messages`: nova policy permitindo driver ler/inserir nos pedidos onde `driver_user_id = auth.uid()`. Aproveitar `can_read_order` que já contempla driver.
- **UI**:
  - No `DriverDashboard`, botão "Chat" em cada card que abre `/entregador/pedido/<id>/chat`.
  - Nova rota com componente reusando `OrderChat` (passar `sender="driver"`).
  - No tracking do cliente (`OrderTracking`), quando há `driver_user_id`, mostrar dois chats: "Loja" e "Entregador" (tabs ou botões).
  - O componente `OrderChat` precisa filtrar mensagens pelo `sender` esperado e suportar 3 lados.

## Arquivos

**Editados**:
- `src/pages/DriverAuth.tsx` (telefone+senha)
- `src/components/store/DriversEditor.tsx` (nome+telefone+senha)
- `supabase/functions/link-driver/index.ts` (cria user via admin com e-mail sintético)
- `src/pages/DriverDashboard.tsx` (desistir, maps por endereço, botão chat)
- `src/pages/OrderTracking.tsx` (status `picked_up` + chat com entregador)
- `src/hooks/useCustomerNotifications.ts` (notificação `picked_up`)
- `src/pages/OrderManager.tsx` (verificar fluxo)
- `src/pages/Reports.tsx` (seção entregadores)
- `src/components/delivery/OrderChat.tsx` (suporte sender driver)
- `src/App.tsx` (rota chat do entregador)
- `src/types/store.ts` (sender driver)

**Migration**: adicionar valor `'driver'` no enum `chat_sender` + policies pro driver no chat.

Confirma para eu seguir?