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

-- Data models for Demo Insurance: two folders and two models, the first with two versions.
do $$
declare
	demo_tenant uuid := '00000000-0000-4000-a000-000000000001';
	acme_tenant uuid := '00000000-0000-4000-a000-000000000002';
	erik uuid := '00000000-0000-4000-b000-000000000002';
	olivia uuid := '00000000-0000-4000-b000-000000000003';
	insurance_folder uuid := '00000000-0000-4000-c000-000000000001';
	policies_folder uuid := '00000000-0000-4000-c000-000000000002';
	acme_folder uuid := '00000000-0000-4000-c000-000000000003';
	policy_model uuid := '00000000-0000-4000-d000-000000000001';
	onboarding_model uuid := '00000000-0000-4000-d000-000000000002';
	tenancy_model uuid := '00000000-0000-4000-d000-000000000003';
	v1 jsonb;
	v2 jsonb;
	latest uuid;
begin
	insert into public.folders (id, tenant_id, kind, parent_id, name, created_by) values
		(insurance_folder, demo_tenant, 'data_model', null, 'Insurance', erik),
		(policies_folder, demo_tenant, 'data_model', insurance_folder, 'Policies', erik),
		(acme_folder, acme_tenant, 'data_model', null, 'Tenancy', olivia);

	-- Policy letter -----------------------------------------------------------------------
	v1 := $json${
		"groups": [
			{ "id": "grp_letter", "title": { "en": "Letter details", "nl": "Briefgegevens" },
			  "description": { "en": "Shown at the top of the letter", "nl": "Bovenaan de brief" } }
		],
		"fields": [
			{ "id": "fld_salutation", "name": "salutation", "type": "list", "source": "data", "required": true,
			  "groupId": null, "label": { "en": "Salutation", "nl": "Aanhef" },
			  "options": [
				{ "value": "mr", "label": { "en": "Mr", "nl": "Dhr." } },
				{ "value": "ms", "label": { "en": "Ms", "nl": "Mevr." } },
				{ "value": "x", "label": { "en": "Mx", "nl": "Beste" } }
			  ] },
			{ "id": "fld_firstname", "name": "firstName", "type": "text", "source": "data", "required": true,
			  "groupId": null, "label": { "en": "First name", "nl": "Voornaam" } },
			{ "id": "fld_lastname", "name": "lastName", "type": "text", "source": "data", "required": true,
			  "groupId": null, "label": { "en": "Last name", "nl": "Achternaam" } },
			{ "id": "fld_email", "name": "email", "type": "email", "source": "data", "required": false,
			  "groupId": null, "label": { "en": "Email", "nl": "E-mail" } },
			{ "id": "fld_policyno", "name": "policyNumber", "type": "text", "source": "data", "required": true,
			  "groupId": null, "label": { "en": "Policy number", "nl": "Polisnummer" } },
			{ "id": "fld_subject", "name": "subject", "type": "text", "source": "userinput", "required": true,
			  "groupId": "grp_letter", "label": { "en": "Subject", "nl": "Onderwerp" },
			  "input": { "type": "plain", "help": { "en": "Shown in the letter heading", "nl": "Staat in de kop van de brief" },
			             "default": "", "validation": { "maxLength": 80 } } },
			{ "id": "fld_letterdate", "name": "letterDate", "type": "date", "source": "userinput", "required": true,
			  "groupId": "grp_letter", "label": { "en": "Date of writing", "nl": "Datum" },
			  "input": { "type": "date", "help": {}, "default": "today", "validation": {} } }
		]
	}$json$;

	v2 := jsonb_set(v1, '{fields}', (v1 -> 'fields') || $json$[
		{ "id": "fld_premium", "name": "premium", "type": "number", "source": "data", "required": false,
		  "groupId": null, "label": { "en": "Monthly premium", "nl": "Maandpremie" } },
		{ "id": "fld_intro", "name": "introText", "type": "text", "source": "userinput", "required": false,
		  "groupId": "grp_letter", "label": { "en": "Introduction", "nl": "Inleiding" },
		  "input": { "type": "richtext", "help": { "en": "Opening paragraph of the letter" }, "default": "",
		             "validation": {} } }
	]$json$::jsonb);

	insert into public.data_models (id, tenant_id, folder_id, name, description, created_by, created_at)
	values (policy_model, demo_tenant, policies_folder, 'Policy letter',
		'Customer and policy fields for policy letters', erik, now() - interval '3 days');
	insert into public.data_model_versions (tenant_id, model_id, version_no, definition, comment, created_by, created_at)
	values (demo_tenant, policy_model, 1, v1, 'First version', erik, now() - interval '3 days');
	insert into public.data_model_versions (tenant_id, model_id, version_no, definition, comment, created_by, created_at)
	values (demo_tenant, policy_model, 2, v2, 'Added premium and introduction', erik, now() - interval '1 day')
	returning id into latest;
	update public.data_models set latest_version_id = latest where id = policy_model;

	-- Customer onboarding -----------------------------------------------------------------
	insert into public.data_models (id, tenant_id, folder_id, name, description, created_by)
	values (onboarding_model, demo_tenant, insurance_folder, 'Customer onboarding',
		'Welcome pack for new customers', erik);
	insert into public.data_model_versions (tenant_id, model_id, version_no, definition, comment, created_by)
	values (demo_tenant, onboarding_model, 1, $json${
		"groups": [],
		"fields": [
			{ "id": "fld_customerid", "name": "customerId", "type": "text", "source": "data", "required": true,
			  "groupId": null, "label": { "en": "Customer number", "nl": "Klantnummer" } },
			{ "id": "fld_name", "name": "fullName", "type": "text", "source": "data", "required": true,
			  "groupId": null, "label": { "en": "Full name", "nl": "Volledige naam" } },
			{ "id": "fld_start", "name": "startDate", "type": "date", "source": "data", "required": true,
			  "groupId": null, "label": { "en": "Start date", "nl": "Ingangsdatum" } },
			{ "id": "fld_paperless", "name": "paperless", "type": "boolean", "source": "data", "required": false,
			  "groupId": null, "label": { "en": "Paperless", "nl": "Papierloos" } }
		]
	}$json$, 'First version', erik)
	returning id into latest;
	update public.data_models set latest_version_id = latest where id = onboarding_model;

	-- Acme Housing (other tenant, to check isolation) --------------------------------------
	insert into public.data_models (id, tenant_id, folder_id, name, created_by)
	values (tenancy_model, acme_tenant, acme_folder, 'Tenancy agreement', olivia);
	insert into public.data_model_versions (tenant_id, model_id, version_no, definition, comment, created_by)
	values (acme_tenant, tenancy_model, 1, $json${
		"groups": [],
		"fields": [
			{ "id": "fld_tenant", "name": "tenantName", "type": "text", "source": "data", "required": true,
			  "groupId": null, "label": { "en": "Tenant name", "nl": "Naam huurder" } }
		]
	}$json$, 'First version', olivia)
	returning id into latest;
	update public.data_models set latest_version_id = latest where id = tenancy_model;
end;
$$;
