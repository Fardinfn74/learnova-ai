-- Additive migration: Versioned curriculum provenance & hybrid FTS + pgvector RAG RPC.
-- Depends on: 20261219000100_data_lifecycle_and_rag.sql
-- Rollback SQL (safe additive drop):
--   drop function if exists public.match_knowledge_chunks(text, vector, integer, text);
--   drop index if exists public.knowledge_chunks_public_source_ref_uidx;
--   alter table public.knowledge_chunks drop column if exists corpus_version;

alter table public.knowledge_chunks
  add column if not exists corpus_version text not null default 'nctb-core-v1.2';

create unique index if not exists knowledge_chunks_public_source_ref_uidx
  on public.knowledge_chunks (source_ref)
  where owner_id is null;

-- Optional vector cosine similarity blended with Postgres FTS lexical rank.
-- Strictly scoped to shared public curriculum (owner_id is null) OR the calling user's own rows.
create or replace function public.match_knowledge_chunks(
  p_query text,
  p_embedding vector(768) default null,
  p_match_count integer default 5,
  p_subject text default null
)
returns table (
  id uuid,
  source_type text,
  source_ref text,
  title text,
  subject text,
  content text,
  corpus_version text,
  lexical_score double precision,
  vector_score double precision,
  combined_score double precision
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_limit int := least(greatest(coalesce(p_match_count, 5), 1), 20);
  v_tsq tsquery := null;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if coalesce(trim(p_query), '') <> '' then
    v_tsq := plainto_tsquery('english', trim(p_query));
  end if;

  return query
  with candidates as (
    select
      kc.id,
      kc.source_type,
      kc.source_ref,
      kc.title,
      kc.subject,
      kc.content,
      kc.corpus_version,
      case when v_tsq is not null then ts_rank_cd(kc.tsv, v_tsq)::double precision else 0.0 end as lex,
      case
        when p_embedding is not null and kc.embedding is not null
          then greatest(0.0, 1.0 - (kc.embedding <=> p_embedding)::double precision)
        else 0.0
      end as vec
    from public.knowledge_chunks kc
    where (kc.owner_id is null or kc.owner_id = v_uid)
      and (p_subject is null or kc.subject = p_subject)
      and (
        (v_tsq is not null and kc.tsv @@ v_tsq)
        or (p_embedding is not null and kc.embedding is not null)
      )
  )
  select
    c.id,
    c.source_type,
    c.source_ref,
    c.title,
    c.subject,
    c.content,
    c.corpus_version,
    round(c.lex::numeric, 4)::double precision as lexical_score,
    round(c.vec::numeric, 4)::double precision as vector_score,
    round((
      case
        when p_embedding is not null then (0.4 * c.lex + 0.6 * c.vec)
        else c.lex
      end
    )::numeric, 4)::double precision as combined_score
  from candidates c
  order by combined_score desc, c.title asc
  limit v_limit;
end;
$$;

revoke all on function public.match_knowledge_chunks(text, vector, integer, text) from public, anon;
grant execute on function public.match_knowledge_chunks(text, vector, integer, text) to authenticated;
