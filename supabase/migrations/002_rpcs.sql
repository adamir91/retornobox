-- ============================================================================
-- RetornoBox | Etapa 1B — RPCs transacionais de retorno (alinhamento de domínio)
-- ----------------------------------------------------------------------------
-- Depende de 001_schema_and_rls.sql (inclui public.current_loja_id()).
-- Todas as funções são SECURITY INVOKER: respeitam integralmente o RLS do
-- usuário autenticado. A concorrência é controlada por SELECT ... FOR UPDATE
-- na linha da loja (serializa mutações do tenant) e na linha do retorno.
-- p_data_servico omitido usa a data corrente em America/Sao_Paulo;
-- p_data_prevista é informado pelo negócio (30/60/90/180/365 dias ou data futura).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. registrar_atendimento
--    Registra cliente/veículo (reutilizando placa normalizada), abre o serviço
--    e cria o retorno inicial (servico_origem_id = serviço criado,
--    servico_retorno_id = NULL). Idempotente por (loja_id, idempotency_key).
-- ----------------------------------------------------------------------------
create or replace function public.registrar_atendimento(
  p_cliente_nome      text,
  p_placa             text,
  p_servico_descricao text,
  p_idempotency_key   text,
  p_data_prevista     date,
  p_cliente_id        uuid default null,
  p_cliente_telefone  text default null,
  p_cliente_email     text default null,
  p_veiculo_marca     text default null,
  p_veiculo_modelo    text default null,
  p_veiculo_cor       text default null,
  p_valor             numeric(12,2) default null,
  p_data_servico      date default null
)
returns table (
  retorno_id uuid,
  servico_id uuid,
  cliente_id uuid,
  veiculo_id uuid
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_loja          uuid;
  v_placa_norm    text;
  v_data_servico  date;
  v_cliente_id    uuid;
  v_veiculo_id    uuid;
  v_servico_id    uuid;
  v_retorno_id    uuid;
begin
  v_loja := public.current_loja_id();
  if v_loja is null then
    raise exception 'Loja não resolvida para o usuário autenticado' using errcode = '42501';
  end if;

  -- Lock do tenant + validação de loja ativa (serializa criações concorrentes).
  perform 1 from public.lojas as l
    where l.id = v_loja and l.ativa = true
    for update;
  if not found then
    raise exception 'Loja inativa ou inexistente' using errcode = '42501';
  end if;

  if p_servico_descricao is null or btrim(p_servico_descricao) = '' then
    raise exception 'Descrição do serviço é obrigatória' using errcode = '22023';
  end if;
  if p_idempotency_key is null or btrim(p_idempotency_key) = '' then
    raise exception 'Chave de idempotência é obrigatória' using errcode = '22023';
  end if;
  if p_data_prevista is null then
    raise exception 'Data prevista de retorno é obrigatória' using errcode = '22023';
  end if;
  if p_valor is not null and p_valor < 0 then
    raise exception 'Valor do serviço não pode ser negativo' using errcode = '22023';
  end if;
  if p_cliente_id is null and (p_cliente_nome is null or btrim(p_cliente_nome) = '') then
    raise exception 'Nome do cliente é obrigatório' using errcode = '22023';
  end if;

  -- Replay idempotente.
  select r.id, r.servico_origem_id, r.cliente_id, r.veiculo_id
    into v_retorno_id, v_servico_id, v_cliente_id, v_veiculo_id
    from public.retornos as r
    where r.loja_id = v_loja and r.idempotency_key = btrim(p_idempotency_key)
    for update;
  if found then
    return query select v_retorno_id, v_servico_id, v_cliente_id, v_veiculo_id;
    return;
  end if;

  -- Mesma normalização da coluna gerada public.veiculos.placa_normalizada.
  v_placa_norm := regexp_replace(upper(btrim(p_placa)), '[^A-Z0-9]', '', 'g');
  if v_placa_norm = '' then
    raise exception 'Placa inválida' using errcode = '22023';
  end if;

  v_data_servico := coalesce(
    p_data_servico,
    (pg_catalog.now() at time zone 'America/Sao_Paulo')::date
  );

  if p_cliente_id is not null then
    select c.id into v_cliente_id
      from public.clientes as c
      where c.id = p_cliente_id and c.loja_id = v_loja
      for update;
    if not found then
      raise exception 'Cliente não encontrado nesta loja' using errcode = '22023';
    end if;
  else
    insert into public.clientes (loja_id, nome, telefone, email)
    values (v_loja, btrim(p_cliente_nome), p_cliente_telefone, p_cliente_email)
    returning id into v_cliente_id;
  end if;

  select v.id into v_veiculo_id
    from public.veiculos as v
    where v.loja_id = v_loja and v.placa_normalizada = v_placa_norm
    for update;

  if not found then
    insert into public.veiculos (loja_id, cliente_id, placa, marca, modelo, cor)
    values (v_loja, v_cliente_id, btrim(p_placa), p_veiculo_marca, p_veiculo_modelo, p_veiculo_cor)
    returning id into v_veiculo_id;
  end if;

  insert into public.servicos (
    loja_id, cliente_id, veiculo_id, descricao, valor, data_servico, status
  )
  values (
    v_loja, v_cliente_id, v_veiculo_id, btrim(p_servico_descricao),
    coalesce(p_valor, 0), v_data_servico, 'aguardando_retorno'
  )
  returning id into v_servico_id;

  insert into public.retornos (
    loja_id, servico_origem_id, servico_retorno_id, cliente_id, veiculo_id,
    data_prevista, adiado_ate, data_contato, status, idempotency_key
  )
  values (
    v_loja, v_servico_id, null, v_cliente_id, v_veiculo_id,
    p_data_prevista, null, null, 'pendente', btrim(p_idempotency_key)
  )
  returning id into v_retorno_id;

  return query select v_retorno_id, v_servico_id, v_cliente_id, v_veiculo_id;
end;
$$;

revoke all on function public.registrar_atendimento(
  text, text, text, text, date, uuid, text, text, text, text, text, numeric, date
) from public;
grant execute on function public.registrar_atendimento(
  text, text, text, text, date, uuid, text, text, text, text, text, numeric, date
) to authenticated;

-- ----------------------------------------------------------------------------
-- 2. converter_retorno
--    Conclui o retorno de origem (status = 'convertido' + data_contato) e cria
--    o novo serviço + novo retorno, cujo servico_retorno_id aponta para o novo
--    serviço (único por loja). Idempotente por (loja_id, idempotency_key).
-- ----------------------------------------------------------------------------
create or replace function public.converter_retorno(
  p_retorno_id        uuid,
  p_servico_descricao text,
  p_idempotency_key   text,
  p_data_prevista     date,
  p_valor             numeric(12,2) default null,
  p_data_servico      date default null
)
returns table (
  retorno_id uuid,
  servico_id uuid
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_loja              uuid;
  v_data_servico      date;
  v_status            text;
  v_cliente_id        uuid;
  v_veiculo_id        uuid;
  v_servico_origem_id uuid;
  v_novo_servico_id   uuid;
  v_novo_retorno_id   uuid;
begin
  v_loja := public.current_loja_id();
  if v_loja is null then
    raise exception 'Loja não resolvida para o usuário autenticado' using errcode = '42501';
  end if;

  perform 1 from public.lojas as l
    where l.id = v_loja and l.ativa = true
    for update;
  if not found then
    raise exception 'Loja inativa ou inexistente' using errcode = '42501';
  end if;

  if p_servico_descricao is null or btrim(p_servico_descricao) = '' then
    raise exception 'Descrição do serviço é obrigatória' using errcode = '22023';
  end if;
  if p_idempotency_key is null or btrim(p_idempotency_key) = '' then
    raise exception 'Chave de idempotência é obrigatória' using errcode = '22023';
  end if;
  if p_data_prevista is null then
    raise exception 'Data prevista de retorno é obrigatória' using errcode = '22023';
  end if;
  if p_valor is not null and p_valor < 0 then
    raise exception 'Valor do serviço não pode ser negativo' using errcode = '22023';
  end if;

  -- Replay idempotente antes de alterar o retorno de origem.
  select r.id, r.servico_retorno_id
    into v_novo_retorno_id, v_novo_servico_id
    from public.retornos as r
    where r.loja_id = v_loja and r.idempotency_key = btrim(p_idempotency_key)
    for update;
  if found then
    return query select v_novo_retorno_id, v_novo_servico_id;
    return;
  end if;

  select r.status, r.cliente_id, r.veiculo_id, r.servico_origem_id
    into v_status, v_cliente_id, v_veiculo_id, v_servico_origem_id
    from public.retornos as r
    where r.id = p_retorno_id and r.loja_id = v_loja
    for update;
  if not found then
    raise exception 'Retorno não encontrado nesta loja' using errcode = '22023';
  end if;
  if v_status not in ('pendente', 'contatado') then
    raise exception 'Somente retornos pendentes ou contatados podem ser convertidos'
      using errcode = '22023';
  end if;

  v_data_servico := coalesce(
    p_data_servico,
    (pg_catalog.now() at time zone 'America/Sao_Paulo')::date
  );

  insert into public.servicos (
    loja_id, cliente_id, veiculo_id, descricao, valor, data_servico, status
  )
  values (
    v_loja, v_cliente_id, v_veiculo_id, btrim(p_servico_descricao),
    coalesce(p_valor, 0), v_data_servico, 'aguardando_retorno'
  )
  returning id into v_novo_servico_id;

  update public.retornos as r
    set status = 'convertido',
        data_contato = coalesce(r.data_contato, pg_catalog.now())
    where r.id = p_retorno_id and r.loja_id = v_loja;

  insert into public.retornos (
    loja_id, servico_origem_id, servico_retorno_id, cliente_id, veiculo_id,
    data_prevista, adiado_ate, data_contato, status, idempotency_key
  )
  values (
    v_loja, v_servico_origem_id, v_novo_servico_id, v_cliente_id, v_veiculo_id,
    p_data_prevista, null, null, 'pendente', btrim(p_idempotency_key)
  )
  returning id into v_novo_retorno_id;

  return query select v_novo_retorno_id, v_novo_servico_id;
end;
$$;

revoke all on function public.converter_retorno(uuid, text, text, date, numeric, date) from public;
grant execute on function public.converter_retorno(uuid, text, text, date, numeric, date) to authenticated;

-- ----------------------------------------------------------------------------
-- 3. adiar_retorno
--    Valida p_adiar_ate > coalesce(adiado_ate, data_prevista), registra o
--    adiamento em public.retornos_historico (datas como date) e atualiza somente
--    adiado_ate, preservando data_prevista original.
--    Retorna o id do registro de auditoria criado.
-- ----------------------------------------------------------------------------
create or replace function public.adiar_retorno(
  p_retorno_id uuid,
  p_adiar_ate  date,
  p_motivo     text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_loja         uuid;
  v_retorno      public.retornos%rowtype;
  v_data_base    date;
  v_historico_id uuid;
begin
  v_loja := public.current_loja_id();
  if v_loja is null then
    raise exception 'Loja não resolvida para o usuário autenticado' using errcode = '42501';
  end if;

  perform 1 from public.lojas as l
    where l.id = v_loja and l.ativa = true
    for update;
  if not found then
    raise exception 'Loja inativa ou inexistente' using errcode = '42501';
  end if;

  select *
    into v_retorno
    from public.retornos as r
    where r.id = p_retorno_id and r.loja_id = v_loja
    for update;
  if not found then
    raise exception 'Retorno não encontrado nesta loja' using errcode = '22023';
  end if;
  if v_retorno.status not in ('pendente', 'contatado') then
    raise exception 'Somente retornos pendentes ou contatados podem ser adiados'
      using errcode = '22023';
  end if;

  v_data_base := coalesce(v_retorno.adiado_ate, v_retorno.data_prevista);
  if p_adiar_ate is null or p_adiar_ate <= v_data_base then
    raise exception 'p_adiar_ate (%) deve ser posterior a %', p_adiar_ate, v_data_base
      using errcode = '22023';
  end if;

  insert into public.retornos_historico (
    loja_id, retorno_id, servico_retorno_id,
    data_anterior, data_nova, motivo, criado_por
  )
  values (
    v_loja, v_retorno.id,
    coalesce(v_retorno.servico_retorno_id, v_retorno.servico_origem_id),
    v_data_base, p_adiar_ate, p_motivo, auth.uid()
  )
  returning id into v_historico_id;

  update public.retornos as r
    set adiado_ate = p_adiar_ate
    where r.id = v_retorno.id and r.loja_id = v_loja;

  return v_historico_id;
end;
$$;

revoke all on function public.adiar_retorno(uuid, date, text) from public;
grant execute on function public.adiar_retorno(uuid, date, text) to authenticated;
