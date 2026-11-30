-- Per-tenant panel settings (pilot mode and its people, shared mailboxes...). Shape: TenantSettings in apps/web.
alter table tenants add column settings jsonb not null default '{}'::jsonb;
