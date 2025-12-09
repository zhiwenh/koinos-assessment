import React, { createContext, useCallback, useContext, useState } from 'react';

const DataContext = createContext();

export function DataProvider({ children }) {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchItems = useCallback(async (params = {}, signal = null) => {
    // Don't update state if request was aborted
    if (signal?.aborted) return;

    setLoading(true);
    setError(null);
    try {
      const { page, limit, q = '' } = params;
      const queryParams = new URLSearchParams();
      // Only add page and limit if they're explicitly provided (for pagination during search)
      if (page !== undefined) queryParams.append('page', page);
      if (limit !== undefined) queryParams.append('limit', limit);
      // Always include q param, even if empty (for consistency)
      queryParams.append('q', q);

      const res = await fetch(`http://localhost:3001/api/items?${queryParams}`, {
        signal // Pass abort signal to fetch
      });
      
      // Check if aborted after fetch completes
      if (signal?.aborted) return;
      
      if (!res.ok) throw new Error('Failed to fetch items');
      
      const json = await res.json();
      
      // Check again before updating state
      if (signal?.aborted) return;
      
      setItems(json.items || []);
      setPagination(json.pagination || null);
    } catch (err) {
      // Don't update state if request was aborted
      if (err.name === 'AbortError' || signal?.aborted) return;
      
      setError(err.message);
      setItems([]);
      setPagination(null);
    } finally {
      // Only update loading state if not aborted
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  return (
    <DataContext.Provider value={{ items, pagination, loading, error, fetchItems }}>
      {children}
    </DataContext.Provider>
  );
}

export const useData = () => useContext(DataContext);