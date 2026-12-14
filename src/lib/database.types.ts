// Database types for the Supabase client.
// Regenerate after changing migrations: `npm run db:types` (needs the local stack running).
// Hand-written for the first migration; the generator output has the same shape.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
	public: {
		Tables: {
			tenants: {
				Row: {
					id: string;
					name: string;
					slug: string;
					settings: Json;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					name: string;
					slug: string;
					settings?: Json;
					created_at?: string;
					updated_at?: string;
				};
				Update: {
					id?: string;
					name?: string;
					slug?: string;
					settings?: Json;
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
					locale: string | null;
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
					locale?: string | null;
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
					locale?: string | null;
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
			folders: {
				Row: {
					id: string;
					tenant_id: string;
					kind: Database['public']['Enums']['folder_kind'];
					parent_id: string | null;
					name: string;
					description: string;
					created_by: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					tenant_id: string;
					kind: Database['public']['Enums']['folder_kind'];
					parent_id?: string | null;
					name: string;
					description?: string;
					created_by?: string | null;
					created_at?: string;
					updated_at?: string;
				};
				Update: {
					id?: string;
					tenant_id?: string;
					kind?: Database['public']['Enums']['folder_kind'];
					parent_id?: string | null;
					name?: string;
					description?: string;
					created_by?: string | null;
					created_at?: string;
					updated_at?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'folders_parent_id_fkey';
						columns: ['parent_id'];
						isOneToOne: false;
						referencedRelation: 'folders';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'folders_tenant_id_fkey';
						columns: ['tenant_id'];
						isOneToOne: false;
						referencedRelation: 'tenants';
						referencedColumns: ['id'];
					}
				];
			};
			data_models: {
				Row: {
					id: string;
					tenant_id: string;
					folder_id: string | null;
					name: string;
					description: string;
					latest_version_id: string | null;
					archived: boolean;
					created_by: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					tenant_id: string;
					folder_id?: string | null;
					name: string;
					description?: string;
					latest_version_id?: string | null;
					archived?: boolean;
					created_by?: string | null;
					created_at?: string;
					updated_at?: string;
				};
				Update: {
					id?: string;
					tenant_id?: string;
					folder_id?: string | null;
					name?: string;
					description?: string;
					latest_version_id?: string | null;
					archived?: boolean;
					created_by?: string | null;
					created_at?: string;
					updated_at?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'data_models_folder_id_fkey';
						columns: ['folder_id'];
						isOneToOne: false;
						referencedRelation: 'folders';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'data_models_latest_version_fkey';
						columns: ['latest_version_id'];
						isOneToOne: false;
						referencedRelation: 'data_model_versions';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'data_models_tenant_id_fkey';
						columns: ['tenant_id'];
						isOneToOne: false;
						referencedRelation: 'tenants';
						referencedColumns: ['id'];
					}
				];
			};
			data_model_versions: {
				Row: {
					id: string;
					tenant_id: string;
					model_id: string;
					version_no: number;
					definition: Json;
					comment: string;
					change_summary: Json | null;
					comment_updated_by: string | null;
					comment_updated_at: string | null;
					created_by: string | null;
					created_at: string;
				};
				Insert: {
					id?: string;
					tenant_id: string;
					model_id: string;
					version_no: number;
					definition: Json;
					comment?: string;
					change_summary?: Json | null;
					comment_updated_by?: string | null;
					comment_updated_at?: string | null;
					created_by?: string | null;
					created_at?: string;
				};
				Update: {
					id?: string;
					tenant_id?: string;
					model_id?: string;
					version_no?: number;
					definition?: Json;
					comment?: string;
					change_summary?: Json | null;
					comment_updated_by?: string | null;
					comment_updated_at?: string | null;
					created_by?: string | null;
					created_at?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'data_model_versions_model_id_fkey';
						columns: ['model_id'];
						isOneToOne: false;
						referencedRelation: 'data_models';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'data_model_versions_tenant_id_fkey';
						columns: ['tenant_id'];
						isOneToOne: false;
						referencedRelation: 'tenants';
						referencedColumns: ['id'];
					}
				];
			};
			content_items: {
				Row: {
					id: string;
					tenant_id: string;
					kind: Database['public']['Enums']['content_kind'];
					folder_id: string | null;
					name: string;
					description: string;
					latest_version_id: string | null;
					archived: boolean;
					created_by: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					tenant_id: string;
					kind: Database['public']['Enums']['content_kind'];
					folder_id?: string | null;
					name: string;
					description?: string;
					latest_version_id?: string | null;
					archived?: boolean;
					created_by?: string | null;
					created_at?: string;
					updated_at?: string;
				};
				Update: {
					id?: string;
					tenant_id?: string;
					kind?: Database['public']['Enums']['content_kind'];
					folder_id?: string | null;
					name?: string;
					description?: string;
					latest_version_id?: string | null;
					archived?: boolean;
					created_by?: string | null;
					created_at?: string;
					updated_at?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'content_items_folder_id_fkey';
						columns: ['folder_id'];
						isOneToOne: false;
						referencedRelation: 'folders';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'content_items_latest_version_fkey';
						columns: ['latest_version_id'];
						isOneToOne: false;
						referencedRelation: 'content_versions';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'content_items_tenant_id_fkey';
						columns: ['tenant_id'];
						isOneToOne: false;
						referencedRelation: 'tenants';
						referencedColumns: ['id'];
					}
				];
			};
			content_versions: {
				Row: {
					id: string;
					tenant_id: string;
					item_id: string;
					version_no: number;
					body: string;
					meta: Json;
					comment: string;
					change_summary: Json | null;
					comment_updated_by: string | null;
					comment_updated_at: string | null;
					created_by: string | null;
					created_at: string;
				};
				Insert: {
					id?: string;
					tenant_id: string;
					item_id: string;
					version_no: number;
					body?: string;
					meta?: Json;
					comment?: string;
					change_summary?: Json | null;
					comment_updated_by?: string | null;
					comment_updated_at?: string | null;
					created_by?: string | null;
					created_at?: string;
				};
				Update: {
					id?: string;
					tenant_id?: string;
					item_id?: string;
					version_no?: number;
					body?: string;
					meta?: Json;
					comment?: string;
					change_summary?: Json | null;
					comment_updated_by?: string | null;
					comment_updated_at?: string | null;
					created_by?: string | null;
					created_at?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'content_versions_item_id_fkey';
						columns: ['item_id'];
						isOneToOne: false;
						referencedRelation: 'content_items';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'content_versions_tenant_id_fkey';
						columns: ['tenant_id'];
						isOneToOne: false;
						referencedRelation: 'tenants';
						referencedColumns: ['id'];
					}
				];
			};
			communication_events: {
				Row: {
					id: number;
					tenant_id: string;
					communication_id: string;
					action: string;
					from_status: Database['public']['Enums']['comm_status'] | null;
					to_status: Database['public']['Enums']['comm_status'];
					actor_id: string | null;
					notes: string | null;
					details: Json;
					created_at: string;
				};
				Insert: {
					tenant_id: string;
					communication_id: string;
					action: string;
					to_status: Database['public']['Enums']['comm_status'];
					from_status?: Database['public']['Enums']['comm_status'] | null;
					actor_id?: string | null;
					notes?: string | null;
					details?: Json;
				};
				Update: { notes?: string | null };
				Relationships: [
					{
						foreignKeyName: 'communication_events_communication_id_fkey';
						columns: ['communication_id'];
						isOneToOne: false;
						referencedRelation: 'communications';
						referencedColumns: ['id'];
					}
				];
			};
			communication_views: {
				Row: { user_id: string; communication_id: string; seen_at: string };
				Insert: { user_id: string; communication_id: string; seen_at?: string };
				Update: { seen_at?: string };
				Relationships: [];
			};
			file_items: {
				Row: {
					id: string;
					tenant_id: string;
					kind: Database['public']['Enums']['file_kind'];
					folder_id: string | null;
					name: string;
					description: string;
					latest_version_id: string | null;
					created_by: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					tenant_id: string;
					kind: Database['public']['Enums']['file_kind'];
					folder_id?: string | null;
					name: string;
					description?: string;
					latest_version_id?: string | null;
					created_by?: string | null;
					created_at?: string;
					updated_at?: string;
				};
				Update: {
					folder_id?: string | null;
					name?: string;
					description?: string;
					latest_version_id?: string | null;
					updated_at?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'file_items_folder_id_fkey';
						columns: ['folder_id'];
						isOneToOne: false;
						referencedRelation: 'folders';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'file_items_latest_version_fkey';
						columns: ['latest_version_id'];
						isOneToOne: false;
						referencedRelation: 'file_versions';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'file_items_tenant_id_fkey';
						columns: ['tenant_id'];
						isOneToOne: false;
						referencedRelation: 'tenants';
						referencedColumns: ['id'];
					}
				];
			};
			file_versions: {
				Row: {
					id: string;
					tenant_id: string;
					item_id: string;
					version_no: number;
					file_path: string;
					file_name: string;
					mime_type: string;
					file_size: number;
					checksum: string;
					meta: Json;
					change_summary: Json | null;
					comment: string;
					comment_updated_by: string | null;
					comment_updated_at: string | null;
					created_by: string | null;
					created_at: string;
				};
				Insert: {
					id?: string;
					tenant_id: string;
					item_id: string;
					version_no: number;
					file_path: string;
					file_name: string;
					mime_type: string;
					file_size: number;
					checksum: string;
					meta?: Json;
					change_summary?: Json | null;
					comment?: string;
					created_by?: string | null;
					created_at?: string;
				};
				Update: {
					comment?: string;
					comment_updated_by?: string | null;
					comment_updated_at?: string | null;
				};
				Relationships: [
					{
						foreignKeyName: 'file_versions_item_id_fkey';
						columns: ['item_id'];
						isOneToOne: false;
						referencedRelation: 'file_items';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'file_versions_tenant_id_fkey';
						columns: ['tenant_id'];
						isOneToOne: false;
						referencedRelation: 'tenants';
						referencedColumns: ['id'];
					}
				];
			};
			communications: {
				Row: {
					id: string;
					tenant_id: string;
					title: string;
					status: Database['public']['Enums']['comm_status'];
					channel: string | null;
					template_item_id: string;
					recipient_source: Json | null;
					content_values: Json;
					field_values: Json;
					sender_user_id: string | null;
					locked_versions: Json | null;
					copied_from_id: string | null;
					recipient_count: number | null;
					submitted_at: string | null;
					created_by: string;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					tenant_id: string;
					title: string;
					status?: Database['public']['Enums']['comm_status'];
					channel?: string | null;
					template_item_id: string;
					recipient_source?: Json | null;
					content_values?: Json;
					field_values?: Json;
					sender_user_id?: string | null;
					locked_versions?: Json | null;
					copied_from_id?: string | null;
					recipient_count?: number | null;
					submitted_at?: string | null;
					created_by?: string;
					created_at?: string;
					updated_at?: string;
				};
				Update: {
					id?: string;
					tenant_id?: string;
					title?: string;
					status?: Database['public']['Enums']['comm_status'];
					channel?: string | null;
					template_item_id?: string;
					recipient_source?: Json | null;
					content_values?: Json;
					field_values?: Json;
					sender_user_id?: string | null;
					locked_versions?: Json | null;
					copied_from_id?: string | null;
					recipient_count?: number | null;
					submitted_at?: string | null;
					created_by?: string;
					created_at?: string;
					updated_at?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'communications_template_item_id_fkey';
						columns: ['template_item_id'];
						isOneToOne: false;
						referencedRelation: 'content_items';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'communications_tenant_id_fkey';
						columns: ['tenant_id'];
						isOneToOne: false;
						referencedRelation: 'tenants';
						referencedColumns: ['id'];
					}
				];
			};
			data_collections: {
				Row: {
					id: string;
					tenant_id: string;
					name: string;
					model_id: string | null;
					columns: string[];
					mapping: Json;
					mapping_confirmed_at: string | null;
					source: Json;
					row_count: number;
					is_temporary: boolean;
					communication_id: string | null;
					created_by: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					tenant_id: string;
					name: string;
					model_id?: string | null;
					columns?: string[];
					mapping?: Json;
					mapping_confirmed_at?: string | null;
					source?: Json;
					row_count?: number;
					is_temporary?: boolean;
					communication_id?: string | null;
					created_by?: string | null;
					created_at?: string;
					updated_at?: string;
				};
				Update: {
					id?: string;
					tenant_id?: string;
					name?: string;
					model_id?: string | null;
					columns?: string[];
					mapping?: Json;
					mapping_confirmed_at?: string | null;
					source?: Json;
					row_count?: number;
					is_temporary?: boolean;
					communication_id?: string | null;
					created_by?: string | null;
					created_at?: string;
					updated_at?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'data_collections_communication_id_fkey';
						columns: ['communication_id'];
						isOneToOne: false;
						referencedRelation: 'communications';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'data_collections_model_id_fkey';
						columns: ['model_id'];
						isOneToOne: false;
						referencedRelation: 'data_models';
						referencedColumns: ['id'];
					}
				];
			};
			collection_records: {
				Row: {
					id: number;
					tenant_id: string;
					collection_id: string;
					row_no: number;
					data: Json;
				};
				Insert: {
					id?: never;
					tenant_id: string;
					collection_id: string;
					row_no: number;
					data: Json;
				};
				Update: {
					id?: never;
					tenant_id?: string;
					collection_id?: string;
					row_no?: number;
					data?: Json;
				};
				Relationships: [
					{
						foreignKeyName: 'collection_records_collection_id_fkey';
						columns: ['collection_id'];
						isOneToOne: false;
						referencedRelation: 'data_collections';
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
			has_privilege: { Args: { p_tenant_id: string; p_privilege: string }; Returns: boolean };
			create_data_model: {
				Args: {
					p_tenant_id: string;
					p_name: string;
					p_description?: string;
					p_folder_id?: string | null;
				};
				Returns: string;
			};
			save_data_model_version: {
				Args: {
					p_model_id: string;
					p_definition: Json;
					p_base_version_no: number;
					p_change_summary?: Json | null;
					p_comment?: string;
				};
				Returns: Database['public']['Tables']['data_model_versions']['Row'];
			};
			create_content_item: {
				Args: {
					p_tenant_id: string;
					p_kind: Database['public']['Enums']['content_kind'];
					p_name: string;
					p_description?: string;
					p_folder_id?: string | null;
				};
				Returns: string;
			};
			save_content_version: {
				Args: {
					p_item_id: string;
					p_body: string;
					p_base_version_no: number;
					p_meta?: Json;
					p_change_summary?: Json | null;
					p_comment?: string;
				};
				Returns: Database['public']['Tables']['content_versions']['Row'];
			};
			create_file_item: {
				Args: {
					p_tenant_id: string;
					p_kind: Database['public']['Enums']['file_kind'];
					p_name: string;
					p_description: string;
					p_folder_id: string | null;
					p_file_path: string;
					p_file_name: string;
					p_mime_type: string;
					p_file_size: number;
					p_checksum: string;
					p_meta?: Json;
				};
				Returns: string;
			};
			save_file_version: {
				Args: {
					p_item_id: string;
					p_base_version_no: number;
					p_file_path: string;
					p_file_name: string;
					p_mime_type: string;
					p_file_size: number;
					p_checksum: string;
					p_meta?: Json;
					p_change_summary?: Json | null;
					p_comment?: string;
				};
				Returns: Database['public']['Tables']['file_versions']['Row'];
			};
			upload_communication_data: {
				Args: {
					p_communication_id: string;
					p_name: string;
					p_columns: string[];
					p_rows: Json;
					p_source?: Json;
					p_mapping?: Json;
				};
				Returns: string;
			};
			transition_communication: {
				Args: { p_communication_id: string; p_action: string; p_notes?: string | null };
				Returns: Database['public']['Enums']['comm_status'];
			};
			duplicate_communication: {
				Args: { p_communication_id: string; p_title: string };
				Returns: string;
			};
			update_tenant_settings: {
				Args: { p_tenant_id: string; p_settings: Json };
				Returns: Json;
			};
			mark_communication_seen: { Args: { p_communication_id: string }; Returns: undefined };
			unseen_communications: {
				Args: { p_tenant_id: string };
				Returns: { list: string; unseen: number }[];
			};
			unseen_communication_ids: { Args: { p_ids: string[] }; Returns: string[] };
			can_read_communication: { Args: { p_communication_id: string }; Returns: boolean };
			set_version_comment: {
				Args: {
					p_resource_type: string;
					p_resource_id: string;
					p_version_no: number;
					p_comment: string;
				};
				Returns: undefined;
			};
		};
		Enums: {
			content_kind: 'template' | 'style' | 'snippet';
			file_kind: 'media' | 'attachment';
			comm_status:
				| 'draft'
				| 'pending_approval'
				| 'rejected'
				| 'waiting'
				| 'queued'
				| 'in_production'
				| 'sent'
				| 'archived';
			folder_kind: 'template' | 'snippet' | 'style' | 'media' | 'attachment' | 'data_model';
		};
		CompositeTypes: { [_ in never]: never };
	};
};
