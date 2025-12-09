import React from 'react';
import { renderHook, act, waitFor } from '@testing-library/react';
import { DataProvider, useData } from '../DataContext';

// Mock fetch
global.fetch = jest.fn();

const mockItems = [
  { id: 1, name: 'Laptop Pro', category: 'Electronics', price: 2499 },
  { id: 2, name: 'Headphones', category: 'Electronics', price: 399 },
  { id: 3, name: 'Monitor', category: 'Electronics', price: 999 }
];

const mockResponse = {
  items: mockItems,
  pagination: {
    page: 1,
    limit: 10,
    total: 3,
    totalPages: 1
  }
};

describe('DataContext', () => {
  beforeEach(() => {
    fetch.mockClear();
  });

  const wrapper = ({ children }) => (
    <DataProvider>{children}</DataProvider>
  );

  it('should provide initial state', () => {
    const { result } = renderHook(() => useData(), { wrapper });
    
    expect(result.current.items).toEqual([]);
    expect(result.current.pagination).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(typeof result.current.fetchItems).toBe('function');
  });

  it('should fetch items successfully', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockResponse
    });

    const { result } = renderHook(() => useData(), { wrapper });

    await act(async () => {
      await result.current.fetchItems({ page: 1, limit: 10, q: '' });
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.items).toEqual(mockItems);
    expect(result.current.pagination).toEqual(mockResponse.pagination);
    expect(result.current.error).toBeNull();
    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:3001/api/items?page=1&limit=10&q=',
      expect.objectContaining({ signal: null })
    );
  });

  it('should handle fetch errors', async () => {
    fetch.mockRejectedValueOnce(new Error('Network error'));

    const { result } = renderHook(() => useData(), { wrapper });

    await act(async () => {
      await result.current.fetchItems({ page: 1, limit: 10, q: '' });
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).toBe('Network error');
    expect(result.current.items).toEqual([]);
    expect(result.current.pagination).toBeNull();
  });

  it('should handle non-ok responses', async () => {
    fetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({})
    });

    const { result } = renderHook(() => useData(), { wrapper });

    await act(async () => {
      await result.current.fetchItems({ page: 1, limit: 10, q: '' });
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).toBe('Failed to fetch items');
  });

  it('should set loading state during fetch', async () => {
    let resolveFetch;
    const fetchPromise = new Promise((resolve) => {
      resolveFetch = resolve;
    });

    fetch.mockReturnValueOnce(fetchPromise);

    const { result } = renderHook(() => useData(), { wrapper });

    act(() => {
      result.current.fetchItems({ page: 1, limit: 10, q: '' });
    });

    expect(result.current.loading).toBe(true);

    await act(async () => {
      resolveFetch({
        ok: true,
        json: async () => mockResponse
      });
      await fetchPromise;
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
  });

  it('should handle abort signal', async () => {
    const abortController = new AbortController();
    abortController.abort();

    const { result } = renderHook(() => useData(), { wrapper });

    await act(async () => {
      await result.current.fetchItems({ page: 1, limit: 10, q: '' }, abortController.signal);
    });

    // Should not call fetch when already aborted
    expect(fetch).not.toHaveBeenCalled();
  });

  it('should build correct query parameters', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockResponse
    });

    const { result } = renderHook(() => useData(), { wrapper });

    await act(async () => {
      await result.current.fetchItems({ page: 2, limit: 10, q: 'laptop' });
    });

    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:3001/api/items?page=2&limit=10&q=laptop',
      expect.any(Object)
    );
  });
});

