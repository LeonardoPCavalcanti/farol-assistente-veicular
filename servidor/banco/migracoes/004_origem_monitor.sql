-- Origem `monitor`: perguntas feitas pela pagina /monitor, que abre o mesmo
-- /ws/dialogo do aplicativo. Sem origem propria elas entrariam como
-- `aplicativo` e misturariam teste de bancada com uso real na analise.
alter table sessao drop constraint sessao_origem_check;
alter table sessao add constraint sessao_origem_check
  check (origem in ('gabarito','console','http','aplicativo','oculos','monitor'));
