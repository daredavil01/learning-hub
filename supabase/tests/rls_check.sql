-- RLS check for public.progress. Paste into the Supabase SQL editor and run.
-- Everything runs in one transaction that is rolled back, so no test data is left behind.
-- Success: a single row "RLS check passed". Failure: an error naming the broken rule.

begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'rls-a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'rls-b@example.test');

-- User A writes and reads their own row.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.progress (kind, item_id, value) values ('task', 'd1-0', 'true');
-- v1 kinds (0002_v1_kinds.sql).
insert into public.progress (kind, item_id, value) values
  ('card', 'q:rag-vs-long-context', '{"s":1,"d":5,"due":"2026-12-09","at":"2026-12-08T10:00:00Z"}'),
  ('quiz', 'w1.abc123', '{"at":"2026-12-08T10:00:00Z","score":5,"answers":{}}'),
  ('rubric', 'core-1.grounding', '{"at":"2026-12-08T10:00:00Z","level":"proficient"}'),
  ('project', 'core-1.repo', '"https://github.com/example/repo"');
do $$ begin
  if (select count(*) from public.progress) <> 5 then raise exception 'user A cannot see their own rows'; end if;

  -- Value shape guards reject malformed new-kind rows.
  begin
    insert into public.progress (kind, item_id, value) values ('milestone', 'bad', 'true');
    raise exception 'a milestone without { at } was accepted';
  exception when check_violation then null; -- expected
  end;
  begin
    insert into public.progress (kind, item_id, value) values ('nope', 'x', 'true');
    raise exception 'an unknown kind was accepted';
  exception when check_violation then null; -- expected
  end;
end $$;

-- User B cannot see, write as, update or delete user A's data.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
do $$ begin
  if (select count(*) from public.progress) <> 0 then raise exception 'user B can see user A''s rows'; end if;

  begin
    insert into public.progress (user_id, kind, item_id, value)
      values ('00000000-0000-0000-0000-00000000000a', 'task', 'x', 'true');
    raise exception 'user B could insert a row as user A';
  exception when insufficient_privilege then null; -- expected
  end;

  begin
    insert into public.progress (user_id, kind, item_id, value)
      values ('00000000-0000-0000-0000-00000000000a', 'card', 'q:x', '{"s":1,"d":5,"due":"2026-12-09"}');
    raise exception 'user B could insert a card row as user A';
  exception when insufficient_privilege then null; -- expected
  end;

  update public.progress set value = 'false' where user_id = '00000000-0000-0000-0000-00000000000a';
  if found then raise exception 'user B updated user A''s row'; end if;

  delete from public.progress where user_id = '00000000-0000-0000-0000-00000000000a';
  if found then raise exception 'user B deleted user A''s row'; end if;
end $$;

-- Signed-out visitors cannot read anything.
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
do $$ begin
  begin
    perform count(*) from public.progress;
    raise exception 'anon can read public.progress';
  exception when insufficient_privilege then null; -- expected
  end;
end $$;

select 'RLS check passed' as result;

rollback;
