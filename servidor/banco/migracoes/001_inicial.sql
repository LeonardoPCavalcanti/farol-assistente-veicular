-- Esquema inicial das conversas. A tabela `migracao` nao esta aqui: ela e
-- criada por src/banco/migrar.js antes de qualquer arquivo, porque e ela que
-- diz se este arquivo ja rodou.

create table sessao (
  id text primary key,
  origem text not null check (origem in ('gabarito','console','http','aplicativo','oculos')),
  commit_git text not null,
  config jsonb not null,
  id_bateria text,
  observacao text,
  iniciada_em timestamptz not null default now(),
  encerrada_em timestamptz
);

-- `seq` aceita nulo porque o turno que falha antes de o dialogo atribuir um
-- seq tambem e gravado, com `erro`. E nao ha unique (id_sessao, seq): o
-- reinicio do servidor recomeca o seq de uma sessao que o app mantem viva, e
-- com unique o turno seguinte seria perdido. Ordem canonica: (em, id).
create table turno (
  id bigserial primary key,
  id_sessao text not null references sessao(id),
  seq int,
  id_turno_app text,
  pergunta text not null,
  confianca_asr real,
  pergunta_combinada text,
  dominio text,
  texto text,
  fonte text,
  fonte_orientacao text,
  confianca real,
  suportada boolean,
  ambiguo boolean,
  urgencia text,
  alerta text,
  simbolo_id int,
  candidatos int[],
  abriu_pendencia boolean not null default false,
  fechou_pendencia boolean not null default false,
  marcos jsonb,
  id_pergunta_gabarito text,
  erro text,
  em timestamptz not null default now()
);
create index turno_sessao_seq on turno (id_sessao, seq);

create table julgamento (
  id bigserial primary key,
  id_turno bigint references turno(id),
  id_pergunta_gabarito text,
  commit_git text not null,
  avaliador text not null,
  classe text not null,
  nota text not null default '',
  em timestamptz not null default now(),
  check (id_turno is not null or id_pergunta_gabarito is not null)
);
create unique index julgamento_gabarito on julgamento (avaliador, id_pergunta_gabarito) where id_turno is null;
create unique index julgamento_turno on julgamento (avaliador, id_turno) where id_turno is not null;
