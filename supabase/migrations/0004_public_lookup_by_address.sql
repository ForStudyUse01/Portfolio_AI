-- Public portfolios are reachable by their address only. Before this, the anon
-- key could list every published snapshot (and any contact details in them).

create function public.get_published_portfolio(p_slug text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select snapshot from public.published_portfolios where slug = p_slug and is_public
$$;

revoke all on function public.get_published_portfolio(text) from public;
grant execute on function public.get_published_portfolio(text) to anon, authenticated, service_role;

drop policy "public portfolios are readable" on public.published_portfolios;
revoke select on public.published_portfolios from anon;
