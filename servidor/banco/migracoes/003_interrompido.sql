-- Turno cortado pelo aplicativo (mensagem `interromper` do protocolo v1). O
-- texto gravado e o que chegou a sair; sem esta coluna um turno interrompido
-- seria indistinguivel de uma resposta curta. Falso nas linhas anteriores, que
-- nao tinham como ser interrompidas.
alter table turno add column interrompido boolean not null default false;
