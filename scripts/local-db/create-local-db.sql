-- ALTERNATIVA SEM DOCKER: instalação nativa do PostgreSQL no Windows.
-- Executar UMA vez como superutilizador (ver docs/FASE1-TAREFAS-DO-UTILIZADOR.md, passo 7B):
--   & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -f scripts\local-db\create-local-db.sql
-- Credenciais apenas locais (mesmas do docker-compose), para os URL do .env.example funcionarem iguais.
CREATE ROLE asvath LOGIN PASSWORD 'asvath_dev';
CREATE DATABASE asvath_print_dev  OWNER asvath;
CREATE DATABASE asvath_print_test OWNER asvath;
