-- ============================================================================
-- Migración 011: Soporte Offline-First y Sincronización Idempotente
-- ============================================================================

-- 1. Registro de operaciones procesadas (garantiza idempotencia ante reintentos)
CREATE TABLE IF NOT EXISTS public.sync_operations_log (
  operation_id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  table_name TEXT NOT NULL,
  record_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('insert', 'upsert', 'update', 'delete')),
  status TEXT NOT NULL DEFAULT 'synced',
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sync_ops_user_processed
  ON public.sync_operations_log (user_id, processed_at DESC);

ALTER TABLE public.sync_operations_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own sync log" ON public.sync_operations_log;
CREATE POLICY "Users manage own sync log"
  ON public.sync_operations_log
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 2. Columnas de control de versión y tombstone (deleted_at) en tablas sincronizables
DO $$
DECLARE
  t TEXT;
  tables TEXT[] := ARRAY[
    'closet_categories',
    'closet_subcategories',
    'closet_items',
    'routines',
    'routine_logs',
    'financial_transactions',
    'shopping_items',
    'savings',
    'debts',
    'budgets',
    'fixed_expenses',
    'habits',
    'habit_logs',
    'calendar_events',
    'wishlist_items',
    'goals',
    'recipes',
    'recipe_logs'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1', t);
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL', t);
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()', t);
    END IF;
  END LOOP;
END $$;
