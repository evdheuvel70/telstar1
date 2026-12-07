-- Local development seed data. Runs after migrations on `npx supabase db reset`.
-- Creates two tenants and three users (password for all: Telstar1!dev).
--   admin@telstar1.local  super admin, member of Demo Insurance
--   erik@demo.local       member of Demo Insurance
--   other@acme.local      member of Acme Housing (used to check tenant isolation)

do $$
declare
	demo_tenant uuid := '00000000-0000-4000-a000-000000000001';
	acme_tenant uuid := '00000000-0000-4000-a000-000000000002';
	u record;
begin
	insert into public.tenants (id, name, slug) values
		(demo_tenant, 'Demo Insurance', 'demo-insurance'),
		(acme_tenant, 'Acme Housing', 'acme-housing');

	for u in
		select * from (values
			('00000000-0000-4000-b000-000000000001'::uuid, 'admin@telstar1.local', 'Platform Admin', 'Administrator', demo_tenant, true),
			('00000000-0000-4000-b000-000000000002'::uuid, 'erik@demo.local', 'Erik Demo', 'Customer service', demo_tenant, false),
			('00000000-0000-4000-b000-000000000003'::uuid, 'other@acme.local', 'Olivia Other', 'Housing officer', acme_tenant, false)
		) as t(id, email, full_name, job_title, tenant_id, super_admin)
	loop
		insert into auth.users (
			instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
			raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
			confirmation_token, recovery_token, email_change_token_new, email_change
		) values (
			'00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
			extensions.crypt('Telstar1!dev', extensions.gen_salt('bf')), now(),
			'{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', u.full_name),
			now(), now(), '', '', '', ''
		);

		insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
		values (
			gen_random_uuid(), u.id, u.id::text,
			jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
			'email', now(), now(), now()
		);

		-- The profile row is created by the on_auth_user_created trigger.
		update public.profiles
		set job_title = u.job_title, phone = '+31 20 123 4567', is_super_admin = u.super_admin
		where id = u.id;

		insert into public.tenant_members (tenant_id, user_id) values (u.tenant_id, u.id);
	end loop;
end;
$$;
