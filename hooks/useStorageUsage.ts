import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabaseClient';

export function useStorageUsage() {
  const [usedBytes, setUsedBytes] = useState(0);
  const [loading, setLoading] = useState(true);

  const calculateUsage = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setUsedBytes(0);
        setLoading(false);
        return;
      }

      // Only count non-trashed files (excluding folders)
      const { data, error } = await supabase
        .from('files')
        .select('file_size, type')
        .eq('user_id', user.id)
        .eq('is_trash', false)
        .neq('type', 'folder');

      if (error) {
        console.error("Error fetching storage usage:", error);
        setLoading(false);
        return;
      }

      if (data) {
        const total = data.reduce((acc, curr) => acc + Number(curr.file_size || 0), 0);
        setUsedBytes(total);
      }
      setLoading(false);
    } catch (err) {
      console.error("Storage calculation error:", err);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Initial fetch
    calculateUsage();

    // Subscribe to changes with debounce
    let timeoutId: NodeJS.Timeout | null = null;
    
    const debouncedCalculate = () => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(calculateUsage, 300);
    };

    const subscription = supabase
      .channel('usage-db-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'files' }, debouncedCalculate)
      .subscribe();

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      supabase.removeChannel(subscription);
    };
  }, [calculateUsage]);

  return { usedBytes, loading, refresh: calculateUsage };
}
