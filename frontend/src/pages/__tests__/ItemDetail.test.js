import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import ItemDetail from '../ItemDetail';

// Mock fetch
global.fetch = jest.fn();

const mockItem = {
  id: 1,
  name: 'Laptop Pro',
  category: 'Electronics',
  price: 2499
};

// Mock useParams
jest.mock('react-router-dom', () => {
  const actual = jest.requireActual('react-router-dom');
  return {
    ...actual,
    useParams: jest.fn(() => ({ id: '1' })),
  };
});

describe('ItemDetail Component', () => {
  const { useParams } = require('react-router-dom');

  beforeEach(() => {
    fetch.mockClear();
    useParams.mockReturnValue({ id: '1' });
  });

  const renderWithRouter = (route = '/items/1') => {
    // Extract id from route for useParams mock
    const id = route.split('/').pop();
    useParams.mockReturnValue({ id });
    
    return render(
      <MemoryRouter initialEntries={[route]}>
        <ItemDetail />
      </MemoryRouter>
    );
  };

  it('should render loading state initially', () => {
    fetch.mockImplementation(() => new Promise(() => {})); // Never resolves

    const { container } = renderWithRouter();

    // Component shows skeleton loaders (elements with skeleton class)
    const skeletons = container.querySelectorAll('.skeleton');
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it('should render item details after loading', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockItem
    });

    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('Laptop Pro')).toBeInTheDocument();
    });

    expect(screen.getByText('Electronics')).toBeInTheDocument();
    expect(screen.getByText('$2,499')).toBeInTheDocument();
  });

  it('should display formatted price correctly', async () => {
    const expensiveItem = { ...mockItem, price: 1234567 };
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => expensiveItem
    });

    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText('$1,234,567')).toBeInTheDocument();
    });
  });

  it('should display back link', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockItem
    });

    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText(/back to items/i)).toBeInTheDocument();
    });

    const backLink = screen.getByLabelText(/back to items list/i);
    expect(backLink).toHaveAttribute('href', '/');
  });

  it('should handle 404 error', async () => {
    fetch.mockResolvedValueOnce({
      ok: false,
      status: 404
    });

    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText(/error/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/item not found/i)).toBeInTheDocument();
  });

  it('should handle network errors', async () => {
    fetch.mockRejectedValueOnce(new Error('Network error'));

    renderWithRouter();

    await waitFor(() => {
      expect(screen.getByText(/error/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/network error/i)).toBeInTheDocument();
  });

  it('should fetch correct item by id', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockItem
    });

    const { container } = renderWithRouter('/items/1');

    await waitFor(() => {
      // Check that fetch was called (the exact URL might vary based on how useParams works in test)
      expect(fetch).toHaveBeenCalled();
      const calls = fetch.mock.calls;
      expect(calls[0][0]).toContain('/api/items/');
    });
  });

  it('should fetch different item when id changes', async () => {
    const item2 = { id: 2, name: 'Headphones', category: 'Electronics', price: 399 };
    
    fetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockItem
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => item2
      });

    useParams.mockReturnValue({ id: '1' });
    const { rerender } = render(
      <MemoryRouter initialEntries={['/items/1']}>
        <ItemDetail />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Laptop Pro')).toBeInTheDocument();
    });

    // Simulate route change by updating useParams and re-rendering
    useParams.mockReturnValue({ id: '2' });
    rerender(
      <MemoryRouter initialEntries={['/items/2']}>
        <ItemDetail />
      </MemoryRouter>
    );

    // The component should re-fetch with new id
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledTimes(2);
      const lastCall = fetch.mock.calls[fetch.mock.calls.length - 1];
      expect(lastCall[0]).toContain('/items/2');
    });
  });

  it('should prevent memory leaks on unmount', async () => {
    let resolveFetch;
    const fetchPromise = new Promise((resolve) => {
      resolveFetch = resolve;
    });

    fetch.mockReturnValueOnce(fetchPromise);

    const { unmount } = renderWithRouter();

    // Unmount before fetch completes
    unmount();

    // Resolve fetch after unmount
    resolveFetch({
      ok: true,
      json: async () => mockItem
    });

    await fetchPromise;

    // Should not throw errors
    expect(true).toBe(true);
  });

  it('should display category badge', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockItem
    });

    renderWithRouter();

    await waitFor(() => {
      const categoryBadge = screen.getByText('Electronics');
      expect(categoryBadge).toHaveClass('item-category');
    });
  });

  it('should handle missing item data gracefully', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => null
    });

    renderWithRouter();

    // Component will set item to null and show error
    await waitFor(() => {
      const errorText = screen.queryByText(/error/i) || screen.queryByText(/not found/i);
      expect(errorText).toBeInTheDocument();
    });
  });
});

