-- ============================================================================
-- RetornoBox | Etapa 1C — Testes de RLS e integridade (alinhados ao domínio)
-- ----------------------------------------------------------------------------
-- Executável via `psql -f` ou Supabase SQL Editor contra um banco com
-- 001_schema_and_rls.sql e 002_rpcs.sql aplicados.
-- Tudo roda em uma única transação com ROLLBACK final: nenhum dado permanece.
-- A autenticação é simulada com SET LOCAL ROLE + claims de JWT, exercitando
-- public.current_loja_id() via auth.uid() / lojas.owner_user_id.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- Helpers de teste (descartados no ROLLBACK)
-- ----------------------------------------------------------------------------
create function public._rb_auth(
  p_uid  uuid default null,
  p_role text default 'authenticated'
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  execute 'reset role';
  if p_role is not null and p_role <> '' then
    execute format('set local role %I', p_role);
  end if;
  perform pg_catalog.set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), true);
  perform pg_catalog.set_config(
    'request.jwt.claims',
    case
      when p_uid is null then ''
      else pg_catalog.json_build_object('sub', p_uid, 'role', p_role)::text
    end,
    true
  );
end;
$$;

create function public._rb_assert(p_condicao boolean, p_cenario text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_condicao is not true then
    raise exception '[FALHA] %', p_cenario;
  end if;
  raise notice '[OK] %', p_cenario;
end;
$$;

create function public._rb_testar_falha(
  p_sql      text,
  p_sqlstate text,
  p_cenario  text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_sqlstate text;
begin
  begin
    execute p_sql;
  exception when others then
    v_sqlstate := sqlstate;
  end;

  if v_sqlstate is null then
    raise exception '[FALHA] %: operação deveria ter falhado (%)', p_cenario, p_sqlstate;
  end if;
  if p_sqlstate is not null and v_sqlstate <> p_sqlstate then
    raise exception '[FALHA] %: esperado SQLSTATE %, obtido %', p_cenario, p_sqlstate, v_sqlstate;
  end if;
  raise notice '[OK] % (SQLSTATE %)', p_cenario, v_sqlstate;
end;
$$;

revoke all on function public._rb_auth(uuid, text) from public;
grant execute on function public._rb_auth(uuid, text) to authenticated, anon;
revoke all on function public._rb_assert(boolean, text) from public;
grant execute on function public._rb_assert(boolean, text) to authenticated, anon;
revoke all on function public._rb_testar_falha(text, text, text) from public;
grant execute on function public._rb_testar_falha(text, text, text) to authenticated, anon;

-- ----------------------------------------------------------------------------
-- Massa de teste: Usuário A / Loja A e Usuário B / Loja B
-- ----------------------------------------------------------------------------
do $$
declare
  v_uid_a  constant uuid := '11111111-1111-4111-8111-111111111111';
  v_uid_b  constant uuid := '22222222-2222-4222-8222-222222222222';
  v_loja_a constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  v_loja_b constant uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  v_hoje   constant date := (now() at time zone 'America/Sao_Paulo')::date;
  v_ret_a  record;
  v_ret_b  record;
begin
  insert into auth.users (
    id, aud, role, email, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values
    (v_uid_a, 'authenticated', 'authenticated', 'rb-user-a@teste.invalid', now(),
     '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', ''),
    (v_uid_b, 'authenticated', 'authenticated', 'rb-user-b@teste.invalid', now(),
     '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', '');

  insert into public.lojas (id, owner_user_id, nome, codigo) values
    (v_loja_a, v_uid_a, 'Loja A', 'RB-LOJA-A'),
    (v_loja_b, v_uid_b, 'Loja B', 'RB-LOJA-B');

  -- Mesma placa em lojas diferentes: deve passar (normaliza para ABC1234).
  perform public._rb_auth(v_uid_a);
  select * into v_ret_a from public.registrar_atendimento(
    p_cliente_nome      => 'Cliente A',
    p_placa             => 'ABC-1234',
    p_servico_descricao => 'Troca de óleo',
    p_idempotency_key   => 'idem-A-1',
    p_data_prevista     => v_hoje + 30,
    p_valor             => 150.00,
    p_data_servico      => v_hoje
  );
  perform set_config('rb.retorno_a', v_ret_a.retorno_id::text, true);
  perform set_config('rb.servico_a', v_ret_a.servico_id::text, true);
  perform set_config('rb.cliente_a', v_ret_a.cliente_id::text, true);
  perform set_config('rb.veiculo_a', v_ret_a.veiculo_id::text, true);

  perform public._rb_auth(v_uid_b);
  select * into v_ret_b from public.registrar_atendimento(
    p_cliente_nome      => 'Cliente B',
    p_placa             => 'abc 1.234',
    p_servico_descricao => 'Lavagem',
    p_idempotency_key   => 'idem-B-1',
    p_data_prevista     => v_hoje + 60,
    p_valor             => 90.00,
    p_data_servico      => v_hoje
  );
  perform set_config('rb.retorno_b', v_ret_b.retorno_id::text, true);
  perform set_config('rb.servico_b', v_ret_b.servico_id::text, true);
  perform set_config('rb.cliente_b', v_ret_b.cliente_id::text, true);
  perform set_config('rb.veiculo_b', v_ret_b.veiculo_id::text, true);
end $$;

-- ----------------------------------------------------------------------------
-- 0. Campos de domínio no registro inicial
-- ----------------------------------------------------------------------------
do $$
declare
  v_uid_a  constant uuid := '11111111-1111-4111-8111-111111111111';
  v_hoje   constant date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform public._rb_auth(v_uid_a);
  perform public._rb_assert(
    (select valor = 150.00 and data_servico = v_hoje
       from public.servicos where id = current_setting('rb.servico_a', true)::uuid),
    'Serviço registra valor e data_servico'
  );
  perform public._rb_assert(
    (select data_prevista = v_hoje + 30
        and adiado_ate is null
        and data_contato is null
        and status = 'pendente'
        and servico_origem_id = current_setting('rb.servico_a', true)::uuid
        and servico_retorno_id is null
       from public.retornos where id = current_setting('rb.retorno_a', true)::uuid),
    'Retorno inicial: data_prevista informada, adiado_ate/data_contato/servico_retorno_id nulos, pendente'
  );
end $$;

-- ----------------------------------------------------------------------------
-- 1. Isolamento entre Usuário A/Loja A e Usuário B/Loja B
-- ----------------------------------------------------------------------------
do $$
declare
  v_uid_a  constant uuid := '11111111-1111-4111-8111-111111111111';
  v_uid_b  constant uuid := '22222222-2222-4222-8222-222222222222';
  v_loja_a constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  v_hoje   constant date := (now() at time zone 'America/Sao_Paulo')::date;
  v_afetados int;
  v_hist_b   uuid;
begin
  perform public._rb_auth(v_uid_a);
  perform public._rb_assert(public.current_loja_id() = v_loja_a, 'A resolve Loja A via auth.uid()');
  perform public._rb_assert((select count(*) from public.clientes) = 1, 'A vê somente seu cliente');
  perform public._rb_assert((select count(*) from public.veiculos) = 1, 'A vê somente seu veículo');
  perform public._rb_assert((select count(*) from public.servicos) = 1, 'A vê somente seu serviço');
  perform public._rb_assert((select count(*) from public.retornos) = 1, 'A vê somente seu retorno');
  perform public._rb_assert(
    (select count(*) from public.clientes where id = current_setting('rb.cliente_b', true)::uuid) = 0,
    'A não vê cliente de B'
  );
  perform public._rb_assert(
    (select count(*) from public.veiculos where id = current_setting('rb.veiculo_b', true)::uuid) = 0,
    'A não vê veículo de B'
  );
  perform public._rb_assert(
    (select count(*) from public.servicos where id = current_setting('rb.servico_b', true)::uuid) = 0,
    'A não vê serviço de B'
  );
  perform public._rb_assert(
    (select count(*) from public.retornos where id = current_setting('rb.retorno_b', true)::uuid) = 0,
    'A não vê retorno de B'
  );

  update public.retornos
    set status = 'ignorado'
    where id = current_setting('rb.retorno_b', true)::uuid;
  get diagnostics v_afetados = row_count;
  perform public._rb_assert(v_afetados = 0, 'UPDATE de A sobre retorno de B não afeta linha');

  perform public._rb_testar_falha(
    format('select public.adiar_retorno(%L, current_date + 90)',
           current_setting('rb.retorno_b', true)::uuid),
    '22023', 'A não pode adiar retorno de B'
  );
  perform public._rb_testar_falha(
    format('select public.converter_retorno(%L, %L, %L, current_date + 90)',
           current_setting('rb.retorno_b', true)::uuid, 'Invasão', 'idem-invasao-A'),
    '22023', 'A não pode converter retorno de B'
  );

  perform public._rb_auth(v_uid_b);
  perform public._rb_assert(public.current_loja_id() = v_loja_b, 'B resolve Loja B via auth.uid()');
  perform public._rb_assert((select count(*) from public.clientes) = 1, 'B vê somente seu cliente');
  perform public._rb_assert(
    (select count(*) from public.retornos where id = current_setting('rb.retorno_a', true)::uuid) = 0,
    'B não vê retorno de A'
  );

  select public.adiar_retorno(
    current_setting('rb.retorno_b', true)::uuid, v_hoje + 75, 'Motivo B'
  ) into v_hist_b;
  perform set_config('rb.historico_b', v_hist_b::text, true);
  perform public._rb_assert((select count(*) from public.retornos_historico) = 1, 'B vê somente seu histórico');

  perform public._rb_auth(v_uid_a);
  perform public._rb_assert((select count(*) from public.retornos_historico) = 0, 'A não vê histórico de B');
  update public.retornos_historico set motivo = 'Invasão'
    where id = current_setting('rb.historico_b', true)::uuid;
  get diagnostics v_afetados = row_count;
  perform public._rb_assert(v_afetados = 0, 'UPDATE de A sobre histórico de B não afeta linha');
end $$;

-- ----------------------------------------------------------------------------
-- 2. Tentativa de FK cruzada entre lojas (deve falhar com 23503)
-- ----------------------------------------------------------------------------
do $$
declare
  v_uid_a  constant uuid := '11111111-1111-4111-8111-111111111111';
  v_loja_a constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  v_hoje   constant date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform public._rb_auth(v_uid_a);

  perform public._rb_testar_falha(
    format('insert into public.veiculos (loja_id, cliente_id, placa) values (%L, %L, %L)',
           v_loja_a, current_setting('rb.cliente_b', true)::uuid, 'XYZ-9876'),
    '23503', 'FK composta impede veículo da Loja A apontar para cliente da Loja B'
  );
  perform public._rb_testar_falha(
    format('insert into public.retornos (loja_id, servico_origem_id, cliente_id, veiculo_id, data_prevista, idempotency_key) '
           || 'values (%L, %L, %L, %L, %L, %L)',
           v_loja_a,
           current_setting('rb.servico_b', true)::uuid,
           current_setting('rb.cliente_a', true)::uuid,
           current_setting('rb.veiculo_a', true)::uuid,
           v_hoje + 30, 'idem-fk-origem'),
    '23503', 'FK composta impede servico_origem_id de outra loja'
  );
  perform public._rb_testar_falha(
    format('insert into public.retornos (loja_id, servico_origem_id, servico_retorno_id, cliente_id, veiculo_id, data_prevista, idempotency_key) '
           || 'values (%L, %L, %L, %L, %L, %L, %L)',
           v_loja_a,
           current_setting('rb.servico_a', true)::uuid,
           current_setting('rb.servico_b', true)::uuid,
           current_setting('rb.cliente_a', true)::uuid,
           current_setting('rb.veiculo_a', true)::uuid,
           v_hoje + 30, 'idem-fk-retorno'),
    '23503', 'FK composta impede servico_retorno_id de outra loja'
  );
  perform public._rb_testar_falha(
    format('insert into public.retornos_historico (loja_id, retorno_id, servico_retorno_id, data_anterior, data_nova) '
           || 'values (%L, %L, %L, %L, %L)',
           v_loja_a,
           current_setting('rb.retorno_b', true)::uuid,
           current_setting('rb.servico_a', true)::uuid,
           v_hoje + 60, v_hoje + 61),
    '23503', 'FK composta impede histórico da Loja A apontar para retorno da Loja B'
  );
end $$;

-- ----------------------------------------------------------------------------
-- 3. Duplicidade de placa: mesma loja falha (23505), lojas diferentes passa
-- ----------------------------------------------------------------------------
do $$
declare
  v_uid_a  constant uuid := '11111111-1111-4111-8111-111111111111';
  v_loja_a constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
begin
  perform public._rb_auth(v_uid_a);
  perform public._rb_testar_falha(
    format('insert into public.veiculos (loja_id, cliente_id, placa) values (%L, %L, %L)',
           v_loja_a, current_setting('rb.cliente_a', true)::uuid, 'abc 1.234'),
    '23505', 'Placa duplicada na mesma loja (após normalização) falha'
  );

  perform public._rb_auth(null, null); -- volta ao role da sessão para visão global
  perform public._rb_assert(
    (select count(*) from public.veiculos where placa_normalizada = 'ABC1234') = 2
    and (select count(distinct loja_id) from public.veiculos where placa_normalizada = 'ABC1234') = 2,
    'Mesma placa normalizada é permitida em lojas diferentes'
  );
end $$;

-- ----------------------------------------------------------------------------
-- 4. Duplicidade de idempotency_key (deve falhar com 23505)
-- ----------------------------------------------------------------------------
do $$
declare
  v_uid_a       constant uuid := '11111111-1111-4111-8111-111111111111';
  v_loja_a      constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  v_hoje        constant date := (now() at time zone 'America/Sao_Paulo')::date;
  v_servico_aux uuid;
  v_replay      record;
begin
  perform public._rb_auth(v_uid_a);

  insert into public.servicos (loja_id, cliente_id, veiculo_id, descricao, valor, data_servico)
  values (
    v_loja_a,
    current_setting('rb.cliente_a', true)::uuid,
    current_setting('rb.veiculo_a', true)::uuid,
    'Serviço auxiliar de teste', 50.00, v_hoje
  )
  returning id into v_servico_aux;

  perform public._rb_testar_falha(
    format('insert into public.retornos (loja_id, servico_origem_id, cliente_id, veiculo_id, data_prevista, idempotency_key) '
           || 'values (%L, %L, %L, %L, %L, %L)',
           v_loja_a, v_servico_aux,
           current_setting('rb.cliente_a', true)::uuid,
           current_setting('rb.veiculo_a', true)::uuid,
           v_hoje + 90, 'idem-A-1'),
    '23505', 'idempotency_key duplicada na mesma loja falha'
  );

  select * into v_replay from public.registrar_atendimento(
    p_cliente_nome      => 'Outro Nome',
    p_placa             => 'XYZ-9999',
    p_servico_descricao => 'Outro serviço',
    p_idempotency_key   => 'idem-A-1',
    p_data_prevista     => v_hoje + 365,
    p_valor             => 10.00
  );
  perform public._rb_assert(
    v_replay.retorno_id = current_setting('rb.retorno_a', true)::uuid,
    'Replay da mesma idempotency_key retorna o retorno original'
  );
end $$;

-- ----------------------------------------------------------------------------
-- 5. adiar_retorno: preserva data_prevista, atualiza só adiado_ate e rejeita
--    data igual ou anterior a coalesce(adiado_ate, data_prevista)
-- ----------------------------------------------------------------------------
do $$
declare
  v_uid_a   constant uuid := '11111111-1111-4111-8111-111111111111';
  v_hoje    constant date := (now() at time zone 'America/Sao_Paulo')::date;
  v_ret_id  uuid;
  v_hist_1  uuid;
  v_hist_2  uuid;
begin
  v_ret_id := current_setting('rb.retorno_a', true)::uuid;
  perform public._rb_auth(v_uid_a);

  perform public._rb_testar_falha(
    format('select public.adiar_retorno(%L, %L, %L)', v_ret_id, v_hoje + 30, 'Igual à prevista'),
    '22023', 'adiar_retorno recusa data igual à data_prevista'
  );
  perform public._rb_testar_falha(
    format('select public.adiar_retorno(%L, %L, %L)', v_ret_id, v_hoje + 29, 'Anterior à prevista'),
    '22023', 'adiar_retorno recusa data anterior à data_prevista'
  );

  select public.adiar_retorno(v_ret_id, v_hoje + 45, 'Adiamento 1') into v_hist_1;
  perform public._rb_assert(
    (select data_prevista = v_hoje + 30
        and adiado_ate = v_hoje + 45
        and data_contato is null
        and status = 'pendente'
       from public.retornos where id = v_ret_id),
    '1º adiamento preserva data_prevista e atualiza somente adiado_ate'
  );
  perform public._rb_assert(
    (select data_anterior = v_hoje + 30
        and data_nova = v_hoje + 45
        and motivo = 'Adiamento 1'
        and criado_por = v_uid_a
       from public.retornos_historico where id = v_hist_1),
    '1º histórico grava data_anterior/data_nova como date e criado_por'
  );

  perform public._rb_testar_falha(
    format('select public.adiar_retorno(%L, %L, %L)', v_ret_id, v_hoje + 45, 'Igual ao adiado'),
    '22023', 'adiar_retorno recusa data igual a adiado_ate'
  );
  perform public._rb_testar_falha(
    format('select public.adiar_retorno(%L, %L, %L)', v_ret_id, v_hoje + 40, 'Anterior ao adiado'),
    '22023', 'adiar_retorno recusa data anterior a adiado_ate'
  );

  select public.adiar_retorno(v_ret_id, v_hoje + 60, 'Adiamento 2') into v_hist_2;
  perform public._rb_assert(
    (select data_prevista = v_hoje + 30 and adiado_ate = v_hoje + 60
       from public.retornos where id = v_ret_id),
    '2º adiamento mantém data_prevista original intacta'
  );
  perform public._rb_assert(
    (select data_anterior = v_hoje + 45 and data_nova = v_hoje + 60
       from public.retornos_historico where id = v_hist_2),
    '2º histórico encadeia a partir de adiado_ate anterior'
  );
  perform public._rb_assert(
    (select count(*) from public.retornos_historico) = 2,
    'A vê seus 2 adiamentos'
  );
end $$;

-- ----------------------------------------------------------------------------
-- 6. converter_retorno: preenche servico_retorno_id, impede dupla conversão e
--    reuso do mesmo serviço em dois retornos
-- ----------------------------------------------------------------------------
do $$
declare
  v_uid_a   constant uuid := '11111111-1111-4111-8111-111111111111';
  v_loja_a  constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  v_hoje    constant date := (now() at time zone 'America/Sao_Paulo')::date;
  v_ret_id  uuid;
  v_conv    record;
  v_replay  record;
  v_afetados int;
begin
  v_ret_id := current_setting('rb.retorno_a', true)::uuid;
  perform public._rb_auth(v_uid_a);

  select * into v_conv from public.converter_retorno(
    p_retorno_id        => v_ret_id,
    p_servico_descricao => 'Retorno convertido',
    p_idempotency_key   => 'idem-conv-A-1',
    p_data_prevista     => v_hoje + 90,
    p_valor             => 80.00,
    p_data_servico      => v_hoje + 5
  );
  perform public._rb_assert(
    (select status = 'convertido'
        and data_contato is not null
        and servico_origem_id = current_setting('rb.servico_a', true)::uuid
        and servico_retorno_id is null
        and data_prevista = v_hoje + 30
        and adiado_ate = v_hoje + 60
       from public.retornos where id = v_ret_id),
    'Retorno de origem marcado convertido com data_contato e datas preservadas'
  );
  perform public._rb_assert(
    (select status = 'pendente'
        and servico_origem_id = current_setting('rb.servico_a', true)::uuid
        and servico_retorno_id = v_conv.servico_id
        and data_prevista = v_hoje + 90
        and adiado_ate is null
        and data_contato is null
        and idempotency_key = 'idem-conv-A-1'
       from public.retornos where id = v_conv.retorno_id),
    'converter_retorno preenche servico_retorno_id com o novo serviço'
  );
  perform public._rb_assert(
    (select valor = 80.00 and data_servico = v_hoje + 5
       from public.servicos where id = v_conv.servico_id),
    'Novo serviço criado na conversão registra valor e data_servico'
  );

  select * into v_replay from public.converter_retorno(
    p_retorno_id        => v_ret_id,
    p_servico_descricao => 'Outra tentativa',
    p_idempotency_key   => 'idem-conv-A-1',
    p_data_prevista     => v_hoje + 120
  );
  perform public._rb_assert(
    v_replay.retorno_id = v_conv.retorno_id and v_replay.servico_id = v_conv.servico_id,
    'Replay da conversão retorna o mesmo par (retorno, serviço)'
  );

  perform public._rb_testar_falha(
    format('select public.converter_retorno(%L, %L, %L, %L)',
           v_ret_id, 'Segunda conversão', 'idem-conv-A-2', v_hoje + 100),
    '22023', 'Dupla conversão do mesmo retorno falha'
  );
  perform public._rb_testar_falha(
    format('insert into public.retornos (loja_id, servico_origem_id, servico_retorno_id, cliente_id, veiculo_id, data_prevista, idempotency_key) '
           || 'values (%L, %L, %L, %L, %L, %L, %L)',
           v_loja_a,
           current_setting('rb.servico_a', true)::uuid,
           v_conv.servico_id,
           current_setting('rb.cliente_a', true)::uuid,
           current_setting('rb.veiculo_a', true)::uuid,
           v_hoje + 100, 'idem-reuso-servico'),
    '23505', 'Reuso do mesmo serviço em dois retornos (INSERT) falha'
  );
  perform public._rb_testar_falha(
    format('update public.retornos set servico_retorno_id = %L where id = %L',
           v_conv.servico_id, v_ret_id),
    '23505', 'Reuso do mesmo serviço em dois retornos (UPDATE) falha'
  );

  update public.retornos
    set status = 'contatado', data_contato = pg_catalog.now()
    where id = v_conv.retorno_id;
  get diagnostics v_afetados = row_count;
  perform public._rb_assert(v_afetados = 1, 'Status contatado é aceito e registra data_contato');
  perform public._rb_testar_falha(
    format('update public.retornos set status = ''agendado'' where id = %L', v_conv.retorno_id),
    '23514', 'Status antigo agendado é rejeitado pelo check'
  );
end $$;

-- ----------------------------------------------------------------------------
-- 7. Execução sem autenticação (deve falhar)
-- ----------------------------------------------------------------------------
do $$
begin
  perform public._rb_auth(null, 'anon');

  perform public._rb_assert((select count(*) from public.lojas) = 0, 'anon não vê lojas');
  perform public._rb_assert((select count(*) from public.clientes) = 0, 'anon não vê clientes');
  perform public._rb_assert((select count(*) from public.veiculos) = 0, 'anon não vê veículos');
  perform public._rb_assert((select count(*) from public.servicos) = 0, 'anon não vê serviços');
  perform public._rb_assert((select count(*) from public.retornos) = 0, 'anon não vê retornos');
  perform public._rb_assert((select count(*) from public.retornos_historico) = 0, 'anon não vê histórico');

  perform public._rb_testar_falha(
    'insert into public.clientes (loja_id, nome) values (''aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'', ''Invasor'')',
    '42501', 'anon não pode inserir cliente'
  );
  perform public._rb_testar_falha(
    'select public.registrar_atendimento(''X'', ''ABC-1234'', ''Serviço'', ''idem-anon'', current_date + 30)',
    '42501', 'anon não pode executar registrar_atendimento'
  );
  perform public._rb_testar_falha(
    format('select public.adiar_retorno(%L, current_date + 1)',
           current_setting('rb.retorno_a', true)::uuid),
    '42501', 'anon não pode executar adiar_retorno'
  );
  perform public._rb_testar_falha(
    'select public.current_loja_id()',
    '42501', 'anon não pode resolver tenant'
  );

  -- authenticated sem sub no JWT também não resolve tenant.
  perform public._rb_auth(null, 'authenticated');
  perform public._rb_assert(public.current_loja_id() is null, 'authenticated sem sub não resolve loja');
  perform public._rb_testar_falha(
    'select public.registrar_atendimento(''X'', ''ABC-1234'', ''Serviço'', ''idem-sem-sub'', current_date + 30)',
    '42501', 'authenticated sem sub não pode registrar atendimento'
  );
  perform public._rb_assert((select count(*) from public.clientes) = 0, 'authenticated sem sub não vê dados');
end $$;

do $$
begin
  raise notice '[OK] RetornoBox: todos os cenários de RLS e integridade validados';
end $$;

rollback;
