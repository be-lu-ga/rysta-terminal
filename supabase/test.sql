-- 仅在已应用 schema.sql 的临时测试库执行；无需注册真实账号。
begin;
insert into auth.users (id) values
  ('11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-222222222222');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","is_anonymous":false}';

do $$
declare
  saved_at timestamptz;
  saved_data jsonb;
begin
  if has_table_privilege('anon', 'public.snapshots', 'select, insert, update, delete, truncate')
     or has_table_privilege('authenticated', 'public.snapshots', 'delete, truncate')
     or has_column_privilege('authenticated', 'public.snapshots', 'updated_at', 'insert, update') then
    raise exception '存档权限过宽';
  end if;
  begin
    insert into public.snapshots (user_id, data, revision)
      values ('22222222-2222-4222-8222-222222222222', '{}', 1);
    raise exception '允许替其他账号创建存档';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.snapshots (user_id, data, revision) values (auth.uid(), '{}', 9);
    raise exception '首版必须为 1';
  exception when check_violation then null;
  end;
  insert into public.snapshots (user_id, data, revision) values (auth.uid(), '{"id":"A"}', 1)
    returning updated_at into saved_at;
  if saved_at < now() or saved_at > clock_timestamp() then raise exception '首传时间异常'; end if;
  begin
    insert into public.snapshots (user_id, data, revision) values (auth.uid(), '{}', 1);
    raise exception '并发首传未报告冲突';
  exception when unique_violation then null;
  end;
  begin
    update public.snapshots set user_id = '22222222-2222-4222-8222-222222222222', revision = 2;
    raise exception '允许转移存档归属';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.snapshots set data = '{}';
    raise exception '写入没有更新版本';
  exception when check_violation then null;
  end;
  update public.snapshots set user_id = auth.uid(), data = '{"id":"A2"}', revision = 2
    where user_id = auth.uid() and revision = 1 returning data, updated_at into saved_data, saved_at;
  if not found or saved_data <> '{"id":"A2"}' or saved_at < now() or saved_at > clock_timestamp() then
    raise exception '本人更新或时间戳异常';
  end if;
  update public.snapshots set data = '{}', revision = 2 where user_id = auth.uid() and revision = 1;
  if found then raise exception '旧版本覆盖了新版本'; end if;
end;
$$;

set local request.jwt.claims = '{"sub":"22222222-2222-4222-8222-222222222222","is_anonymous":false}';
do $$
begin
  if exists (select from public.snapshots) then raise exception '可读取其他账号的存档'; end if;
  update public.snapshots set data = '{}', revision = 3 where revision = 2;
  if found then raise exception '可修改其他账号的存档'; end if;
  insert into public.snapshots (user_id, data, revision) values (auth.uid(), '{"id":"B"}', 1);
  if (select count(*) from public.snapshots) <> 1 then raise exception '账号 B 存档读取错误'; end if;
end;
$$;

set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","is_anonymous":true}';
do $$
begin
  if exists (select from public.snapshots) then raise exception '匿名会话可读取存档'; end if;
  begin
    insert into public.snapshots (user_id, data, revision) values (auth.uid(), '{}', 1);
    raise exception '匿名会话可写入存档';
  exception when insufficient_privilege then null;
  end;
end;
$$;
rollback;
