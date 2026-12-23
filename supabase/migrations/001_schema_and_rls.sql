-- ============================================================================
-- RetornoBox | Etapa 1A — Schema multi-tenant + Row Level Security
-- ----------------------------------------------------------------------------
-- Estratégia de isolamento:
--   * `lojas` é a raiz do tenant.
--   * Toda tabela de negócio possui `loja_id` e `UNIQUE (id, loja_id)`.
--   * Todas as FKs entre tabelas de negócio são compostas, incluindo `loja_id`,
--     impedindo referências cruzadas entre lojas diferentes.
--   * O tenant ativo é resolvido por `public.current_loja_id()`, que lê o claim
--     `auth.jwt() #>> '{app_metadata,loja_id}'` ou, via `auth.uid()`, a loja cujo
--     `owner_user_id` corresponde ao usuário autenticado (helper SECURITY DEFINER
--     sem parâmetros para evitar recursão de RLS).
--   * GUCs de sessão não são aceitos como fonte de tenant: `authenticated`
--     poderia alterá-los via `set_config` e forjar outro tenant.
--   * `service_role` mantém bypass de RLS para tarefas administrativas.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- Helpers de tenant
-- ----------------------------------------------------------------------------
-- SECURITY DEFINER estritamente limitado: sem parâmetros, search_path vazio,
-- somente leitura de public.lojas por auth.uid(). Necessário porque as policies
-- de lojas dependem de current_loja_id() (evita recursão de RLS).
-- Retorna NULL quando o usuário não possui loja ou possui mais de uma (sem
-- adivinhar o tenant; nesse caso o claim do JWT deve definir loja_id).
create or replace function public.loja_id_do_usuario()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  select array_agg(l.id) into v_ids
  from public.lojas as l
  where l.owner_user_id = auth.uid();

  if coalesce(array_length(v_ids, 1), 0) = 1 then
    return v_ids[1];
  end if;

  return null;
end;
$$;

revoke all on function public.loja_id_do_usuario() from public;
grant execute on function public.loja_id_do_usuario() to authenticated;

create or replace function public.current_loja_id()
returns uuid
language sql
stable
set search_path = ''
as $$
  select coalesce(
    nullif(auth.jwt() #>> '{app_metadata,loja_id}', '')::uuid,
    public.loja_id_do_usuario()
  );
$$;

revoke all on function public.current_loja_id() from public;
grant execute on function public.current_loja_id() to authenticated;

-- ----------------------------------------------------------------------------
-- Helper de atualização de timestamps
-- ----------------------------------------------------------------------------
create or replace function public.touch_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. lojas (raiz do tenant)
-- ----------------------------------------------------------------------------
create table public.lojas (
  id            uuid primary key default gen_random_uuid(),
  owner_user_id uuid references auth.users (id) on delete set null,
  nome          text not null check (btrim(nome) <> ''),
  codigo        text not null check (btrim(codigo) <> ''),
  ativa         boolean not null default true,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint lojas_codigo_key unique (codigo)
);

create index lojas_owner_user_id_idx on public.lojas (owner_user_id);
create unique index lojas_owner_user_id_key
  on public.lojas (owner_user_id)
  where owner_user_id is not null;

-- ----------------------------------------------------------------------------
-- 2. clientes
-- ----------------------------------------------------------------------------
create table public.clientes (
  id            uuid primary key default gen_random_uuid(),
  loja_id       uuid not null references public.lojas (id) on delete cascade,
  nome          text not null check (btrim(nome) <> ''),
  telefone      text,
  email         text,
  documento     text,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint clientes_id_loja_id_key unique (id, loja_id)
);

create index clientes_loja_id_idx on public.clientes (loja_id);

-- ----------------------------------------------------------------------------
-- 3. veiculos (placa normalizada: sem pontuação/espaços e em maiúsculas)
-- ----------------------------------------------------------------------------
create table public.veiculos (
  id                 uuid primary key default gen_random_uuid(),
  loja_id            uuid not null references public.lojas (id) on delete cascade,
  cliente_id         uuid not null,
  placa              text not null check (btrim(placa) <> ''),
  placa_normalizada  text generated always as (
                       regexp_replace(upper(btrim(placa)), '[^A-Z0-9]', '', 'g')
                     ) stored,
  marca              text,
  modelo             text,
  cor                text,
  criado_em          timestamptz not null default now(),
  atualizado_em      timestamptz not null default now(),
  constraint veiculos_id_loja_id_key unique (id, loja_id),
  constraint veiculos_loja_id_placa_normalizada_key unique (loja_id, placa_normalizada),
  constraint veiculos_placa_normalizada_valida_chk check (placa_normalizada <> ''),
  constraint veiculos_cliente_loja_fk foreign key (cliente_id, loja_id)
    references public.clientes (id, loja_id) on delete cascade
);

create index veiculos_loja_id_cliente_id_idx on public.veiculos (loja_id, cliente_id);

-- ----------------------------------------------------------------------------
-- 4. servicos
-- ----------------------------------------------------------------------------
create table public.servicos (
  id              uuid primary key default gen_random_uuid(),
  loja_id         uuid not null references public.lojas (id) on delete cascade,
  cliente_id      uuid not null,
  veiculo_id      uuid not null,
  descricao       text not null check (btrim(descricao) <> ''),
  valor           numeric(12,2) not null default 0 check (valor >= 0),
  data_servico    date not null default (now() at time zone 'America/Sao_Paulo')::date,
  status          text not null default 'em_andamento'
                    check (status in ('em_andamento', 'aguardando_retorno', 'finalizado', 'cancelado')),
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now(),
  constraint servicos_id_loja_id_key unique (id, loja_id),
  constraint servicos_cliente_loja_fk foreign key (cliente_id, loja_id)
    references public.clientes (id, loja_id) on delete cascade,
  constraint servicos_veiculo_loja_fk foreign key (veiculo_id, loja_id)
    references public.veiculos (id, loja_id) on delete cascade
);

create index servicos_loja_id_veiculo_id_idx on public.servicos (loja_id, veiculo_id);
create index servicos_loja_id_cliente_id_idx on public.servicos (loja_id, cliente_id);

-- ----------------------------------------------------------------------------
-- 5. retornos (agendamento de retorno)
--    servico_origem_id: serviço que gerou o retorno (sempre preenchido).
--    servico_retorno_id: novo serviço gerado na conversão (nullable; único por loja).
-- ----------------------------------------------------------------------------
create table public.retornos (
  id                  uuid primary key default gen_random_uuid(),
  loja_id             uuid not null references public.lojas (id) on delete cascade,
  servico_origem_id   uuid not null,
  servico_retorno_id  uuid,
  cliente_id          uuid not null,
  veiculo_id          uuid not null,
  data_prevista       date not null,
  adiado_ate          date,
  data_contato        timestamptz,
  status              text not null default 'pendente'
                        check (status in ('pendente', 'contatado', 'convertido', 'ignorado')),
  idempotency_key     text not null check (btrim(idempotency_key) <> ''),
  criado_em           timestamptz not null default now(),
  atualizado_em       timestamptz not null default now(),
  constraint retornos_id_loja_id_key unique (id, loja_id),
  constraint retornos_loja_id_idempotency_key_key unique (loja_id, idempotency_key),
  constraint retornos_loja_id_servico_retorno_id_key unique (loja_id, servico_retorno_id),
  constraint retornos_servico_origem_loja_fk foreign key (servico_origem_id, loja_id)
    references public.servicos (id, loja_id) on delete cascade,
  constraint retornos_servico_retorno_loja_fk foreign key (servico_retorno_id, loja_id)
    references public.servicos (id, loja_id) on delete cascade,
  constraint retornos_cliente_loja_fk foreign key (cliente_id, loja_id)
    references public.clientes (id, loja_id) on delete cascade,
  constraint retornos_veiculo_loja_fk foreign key (veiculo_id, loja_id)
    references public.veiculos (id, loja_id) on delete cascade
);

create index retornos_loja_id_data_prevista_idx
  on public.retornos (loja_id, data_prevista, adiado_ate);

-- ----------------------------------------------------------------------------
-- 6. retornos_historico (auditoria de adiamentos)
-- ----------------------------------------------------------------------------
create table public.retornos_historico (
  id                  uuid primary key default gen_random_uuid(),
  loja_id             uuid not null references public.lojas (id) on delete cascade,
  retorno_id          uuid not null,
  servico_retorno_id  uuid not null,
  data_anterior       date not null,
  data_nova           date not null,
  motivo              text,
  criado_por          uuid references auth.users (id) on delete set null,
  criado_em           timestamptz not null default now(),
  constraint retornos_historico_id_loja_id_key unique (id, loja_id),
  constraint retornos_historico_adiamento_valido_chk check (data_nova > data_anterior),
  constraint retornos_historico_retorno_loja_fk foreign key (retorno_id, loja_id)
    references public.retornos (id, loja_id) on delete cascade,
  constraint retornos_historico_servico_loja_fk foreign key (servico_retorno_id, loja_id)
    references public.servicos (id, loja_id) on delete cascade
);

create index retornos_historico_loja_id_retorno_id_idx
  on public.retornos_historico (loja_id, retorno_id);

-- ----------------------------------------------------------------------------
-- Triggers de atualizado_em
-- ----------------------------------------------------------------------------
create trigger lojas_touch_updated_at before update on public.lojas
  for each row execute function public.touch_atualizado_em();
create trigger clientes_touch_updated_at before update on public.clientes
  for each row execute function public.touch_atualizado_em();
create trigger veiculos_touch_updated_at before update on public.veiculos
  for each row execute function public.touch_atualizado_em();
create trigger servicos_touch_updated_at before update on public.servicos
  for each row execute function public.touch_atualizado_em();
create trigger retornos_touch_updated_at before update on public.retornos
  for each row execute function public.touch_atualizado_em();

-- ============================================================================
-- Row Level Security
-- Nota: PostgreSQL aceita USING em SELECT/UPDATE/DELETE e WITH CHECK em
-- INSERT/UPDATE (SELECT e DELETE não suportam WITH CHECK; INSERT não suporta
-- USING). Todas as tabelas têm política para os 4 comandos.
-- ============================================================================

alter table public.lojas enable row level security;
alter table public.clientes enable row level security;
alter table public.veiculos enable row level security;
alter table public.servicos enable row level security;
alter table public.retornos enable row level security;
alter table public.retornos_historico enable row level security;

-- lojas
create policy lojas_select on public.lojas
  for select to authenticated
  using (id = public.current_loja_id());

create policy lojas_insert on public.lojas
  for insert to authenticated
  with check (owner_user_id = auth.uid());

create policy lojas_update on public.lojas
  for update to authenticated
  using (id = public.current_loja_id())
  with check (id = public.current_loja_id());

create policy lojas_delete on public.lojas
  for delete to authenticated
  using (id = public.current_loja_id());

-- clientes
create policy clientes_select on public.clientes
  for select to authenticated
  using (loja_id = public.current_loja_id());

create policy clientes_insert on public.clientes
  for insert to authenticated
  with check (loja_id = public.current_loja_id());

create policy clientes_update on public.clientes
  for update to authenticated
  using (loja_id = public.current_loja_id())
  with check (loja_id = public.current_loja_id());

create policy clientes_delete on public.clientes
  for delete to authenticated
  using (loja_id = public.current_loja_id());

-- veiculos
create policy veiculos_select on public.veiculos
  for select to authenticated
  using (loja_id = public.current_loja_id());

create policy veiculos_insert on public.veiculos
  for insert to authenticated
  with check (loja_id = public.current_loja_id());

create policy veiculos_update on public.veiculos
  for update to authenticated
  using (loja_id = public.current_loja_id())
  with check (loja_id = public.current_loja_id());

create policy veiculos_delete on public.veiculos
  for delete to authenticated
  using (loja_id = public.current_loja_id());

-- servicos
create policy servicos_select on public.servicos
  for select to authenticated
  using (loja_id = public.current_loja_id());

create policy servicos_insert on public.servicos
  for insert to authenticated
  with check (loja_id = public.current_loja_id());

create policy servicos_update on public.servicos
  for update to authenticated
  using (loja_id = public.current_loja_id())
  with check (loja_id = public.current_loja_id());

create policy servicos_delete on public.servicos
  for delete to authenticated
  using (loja_id = public.current_loja_id());

-- retornos
create policy retornos_select on public.retornos
  for select to authenticated
  using (loja_id = public.current_loja_id());

create policy retornos_insert on public.retornos
  for insert to authenticated
  with check (loja_id = public.current_loja_id());

create policy retornos_update on public.retornos
  for update to authenticated
  using (loja_id = public.current_loja_id())
  with check (loja_id = public.current_loja_id());

create policy retornos_delete on public.retornos
  for delete to authenticated
  using (loja_id = public.current_loja_id());

-- retornos_historico
create policy retornos_historico_select on public.retornos_historico
  for select to authenticated
  using (loja_id = public.current_loja_id());

create policy retornos_historico_insert on public.retornos_historico
  for insert to authenticated
  with check (loja_id = public.current_loja_id());

create policy retornos_historico_update on public.retornos_historico
  for update to authenticated
  using (loja_id = public.current_loja_id())
  with check (loja_id = public.current_loja_id());

create policy retornos_historico_delete on public.retornos_historico
  for delete to authenticated
  using (loja_id = public.current_loja_id());
