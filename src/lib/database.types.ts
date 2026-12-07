// Database types for the Supabase client.
// Regenerate after changing migrations: `npm run db:types` (needs the local stack running).
// Hand-written for the first migration; the generator output has the same shape.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
	public: {
		Tables: {
			tenants: {
				Row: { id: string; name: string; slug: string; created_at: string; updated_at: string };
				Insert: {
					id?: string;
					name: string;
					slug: string;
					created_at?: string;
					updated_at?: string;
				};
				Update: {
					id?: string;
					name?: string;
					slug?: string;
					created_at?: string;
					updated_at?: string;
				};
				Relationships: [];
			};
			profiles: {
				Row: {
					id: string;
					full_name: string;
					job_title: string;
					email: string;
					phone: string;
					signature_path: string | null;
					locale: string;
					is_super_admin: boolean;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id: string;
					full_name?: string;
					job_title?: string;
					email?: string;
					phone?: string;
					signature_path?: string | null;
					locale?: string;
					is_super_admin?: boolean;
					created_at?: string;
					updated_at?: string;
				};
				Update: {
					id?: string;
					full_name?: string;
					job_title?: string;
					email?: string;
					phone?: string;
					signature_path?: string | null;
					locale?: string;
					is_super_admin?: boolean;
					created_at?: string;
					updated_at?: string;
				};
				Relationships: [];
			};
			tenant_members: {
				Row: { tenant_id: string; user_id: string; active: boolean; created_at: string };
				Insert: { tenant_id: string; user_id: string; active?: boolean; created_at?: string };
				Update: { tenant_id?: string; user_id?: string; active?: boolean; created_at?: string };
				Relationships: [
					{
						foreignKeyName: 'tenant_members_tenant_id_fkey';
						columns: ['tenant_id'];
						isOneToOne: false;
						referencedRelation: 'tenants';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'tenant_members_user_id_fkey';
						columns: ['user_id'];
						isOneToOne: false;
						referencedRelation: 'profiles';
						referencedColumns: ['id'];
					}
				];
			};
		};
		Views: { [_ in never]: never };
		Functions: {
			is_super_admin: { Args: never; Returns: boolean };
			is_tenant_member: { Args: { p_tenant_id: string }; Returns: boolean };
			shares_tenant_with: { Args: { p_user_id: string }; Returns: boolean };
		};
		Enums: { [_ in never]: never };
		CompositeTypes: { [_ in never]: never };
	};
};
