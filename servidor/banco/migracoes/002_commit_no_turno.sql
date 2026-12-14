-- Versao do codigo que respondeu cada turno. sessao.commit_git guarda so a da
-- abertura, e o app mantem a sessao viva atraves de reinicios do servidor:
-- depois de um deploy no meio da conversa, os turnos seguintes respondidos pelo
-- codigo novo seriam atribuidos ao commit antigo, e a metrica por commit, que e
-- o motivo de o banco existir, mentiria. Nulo nas linhas anteriores a esta
-- migracao, que nao tem como saber.
alter table turno add column commit_git text;
