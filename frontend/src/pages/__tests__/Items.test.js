import React from 'react';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import Items from '../Items';
import { DataProvider } from '../../state/DataContext';

// Mock react-window
jest.mock('react-window', () => {
  const React = require('react');
  return {
    FixedSizeList: ({ children, itemCount, height }) => (
      <div data-testid="virtual-list" style={{ height }}>
        {Array.from({ length: itemCount }).map((_, index) => (
          <div key={index}>{children({ index, style: {} })}</div>
        ))}
      </div>
    )
  };
});

// Mock fetch
global.fetch = jest.fn();

const mockItems = [
  { id: 1, name: 'Laptop Pro', category: 'Electronics', price: 2499 },
  { id: 2, name: 'Headphones', category: 'Electronics', price: 399 },
  { id: 3, name: 'Monitor', category: 'Electronics', price: 999 },
  { id: 4, name: 'Keyboard', category: 'Electronics', price: 149 },
  { id: 5, name: 'Mouse', category: 'Electronics', price: 79 },
  { id: 6, name: 'Desk', category: 'Furniture', price: 299 },
  { id: 7, name: 'Chair', category: 'Furniture', price: 199 },
  { id: 8, name: 'Lamp', category: 'Furniture', price: 89 },
  { id: 9, name: 'Stand', category: 'Furniture', price: 59 },
  { id: 10, name: 'Mat', category: 'Furniture', price: 35 },
  { id: 11, name: 'Shelf', category: 'Furniture', price: 199 }
];

const createMockResponse = (items, page = 1, limit = 10, total = items.length) => ({
  items: items.slice((page - 1) * limit, page * limit),
  pagination: {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit)
  }
});

const renderWithProviders = (ui) => {
  return render(
    <BrowserRouter>
      <DataProvider>
        {ui}
      </DataProvider>
    </BrowserRouter>
  );
};

describe('Items Component', () => {
  beforeEach(() => {
    fetch.mockClear();
    // Mock window.innerHeight
    Object.defineProperty(window, 'innerHeight', {
      writable: true,
      configurable: true,
      value: 800
    });
  });

  it('should render loading state initially', async () => {
    fetch.mockImplementation(() => new Promise(() => {})); // Never resolves

    const { container } = renderWithProviders(<Items />);

    // Component shows skeleton loaders when loading and items.length === 0
    await waitFor(() => {
      const skeletons = container.querySelectorAll('.skeleton');
      expect(skeletons.length).toBeGreaterThan(0);
    });
  });

  it('should render items list after loading', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => createMockResponse(mockItems)
    });

    renderWithProviders(<Items />);

    await waitFor(() => {
      expect(screen.getByText('Laptop Pro')).toBeInTheDocument();
    });

    expect(screen.getByText('Headphones')).toBeInTheDocument();
    expect(screen.getByText('Monitor')).toBeInTheDocument();
  });

  it('should display item details correctly', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => createMockResponse(mockItems)
    });

    renderWithProviders(<Items />);

    await waitFor(() => {
      expect(screen.getByText('Laptop Pro')).toBeInTheDocument();
    });

    const item = screen.getByText('Laptop Pro').closest('.item-link');
    expect(within(item).getByText('Electronics')).toBeInTheDocument();
    expect(within(item).getByText('$2,499')).toBeInTheDocument();
  });

  it('should handle search input', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => createMockResponse(mockItems)
    });

    renderWithProviders(<Items />);

    await waitFor(() => {
      expect(screen.getByText('Laptop Pro')).toBeInTheDocument();
    });

    const searchInput = screen.getByLabelText(/search items/i);
    fireEvent.change(searchInput, { target: { value: 'laptop' } });

    // Wait for debounce
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('q=laptop'),
        expect.any(Object)
      );
    }, { timeout: 500 });
  });

  it('should reset to page 1 when search changes', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => createMockResponse(mockItems)
    });

    renderWithProviders(<Items />);

    await waitFor(() => {
      expect(screen.getByText('Laptop Pro')).toBeInTheDocument();
    });

    const searchInput = screen.getByLabelText(/search items/i);
    fireEvent.change(searchInput, { target: { value: 'test' } });

    await waitFor(() => {
      const calls = fetch.mock.calls;
      const lastCall = calls[calls.length - 1];
      expect(lastCall[0]).toContain('page=1');
    }, { timeout: 500 });
  });

  it('should display pagination when multiple pages exist', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => createMockResponse(mockItems, 1, 10, 11)
    });

    renderWithProviders(<Items />);

    await waitFor(() => {
      expect(screen.getByText('Laptop Pro')).toBeInTheDocument();
    });

    // Wait for pagination to appear
    await waitFor(() => {
      expect(screen.getByLabelText(/previous page/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/next page/i)).toBeInTheDocument();
    });

    // Text is split across elements, so use a more flexible matcher
    expect(screen.getByLabelText(/total items 11/i)).toBeInTheDocument();
  });

  it('should handle page navigation', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => createMockResponse(mockItems, 1, 10, 11)
    });

    renderWithProviders(<Items />);

    await waitFor(() => {
      expect(screen.getByText('Laptop Pro')).toBeInTheDocument();
    });

    const nextButton = screen.getByLabelText(/next page/i);
    fireEvent.click(nextButton);

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('page=2'),
        expect.any(Object)
      );
    });
  });

  it('should disable previous button on first page', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => createMockResponse(mockItems, 1, 10, 11)
    });

    renderWithProviders(<Items />);

    await waitFor(() => {
      expect(screen.getByText('Laptop Pro')).toBeInTheDocument();
    });

    const prevButton = screen.getByLabelText(/previous page/i);
    expect(prevButton).toBeDisabled();
  });

  it('should disable next button on last page', async () => {
    // Mock response for page 2 of 2 (last page)
    const lastPageResponse = {
      items: mockItems.slice(10, 11), // Only 1 item on last page
      pagination: {
        page: 2,
        limit: 10,
        total: 11,
        totalPages: 2
      }
    };

    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => lastPageResponse
    });

    renderWithProviders(<Items />);

    await waitFor(() => {
      // Wait for the component to render with page 2 data
      expect(screen.getByText('Shelf')).toBeInTheDocument();
    });

    // Wait for currentPage to sync with pagination.page
    await waitFor(() => {
      const nextButton = screen.getByLabelText(/next page/i);
      // Button should be disabled when currentPage >= totalPages
      // After sync, currentPage should be 2, totalPages is 2, so 2 >= 2 should disable
      expect(nextButton).toBeDisabled();
    }, { timeout: 2000 });
  });

  it('should display page numbers in page selector', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => createMockResponse(mockItems, 1, 10, 25)
    });

    renderWithProviders(<Items />);

    await waitFor(() => {
      expect(screen.getByText('1')).toBeInTheDocument();
    });

    // Should show active page
    const page1Button = screen.getByLabelText(/go to page 1/i);
    expect(page1Button).toHaveClass('active');
  });

  it('should handle page number click', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => createMockResponse(mockItems, 1, 10, 25)
    });

    renderWithProviders(<Items />);

    await waitFor(() => {
      expect(screen.getByText('1')).toBeInTheDocument();
    });

    const page2Button = screen.getByLabelText(/go to page 2/i);
    fireEvent.click(page2Button);

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('page=2'),
        expect.any(Object)
      );
    });
  });

  it('should display empty state when no items found', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 } })
    });

    renderWithProviders(<Items />);

    await waitFor(() => {
      expect(screen.getByText(/no items available/i)).toBeInTheDocument();
    });
  });

  it('should display error state', async () => {
    fetch.mockRejectedValueOnce(new Error('Network error'));

    renderWithProviders(<Items />);

    await waitFor(() => {
      expect(screen.getByText(/error/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/network error/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });

  it('should handle retry button click', async () => {
    fetch
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => createMockResponse(mockItems)
      });

    renderWithProviders(<Items />);

    await waitFor(() => {
      expect(screen.getByText(/error/i)).toBeInTheDocument();
    });

    const retryButton = screen.getByRole('button', { name: /retry/i });
    fireEvent.click(retryButton);

    await waitFor(() => {
      expect(screen.getByText('Laptop Pro')).toBeInTheDocument();
    });
  });

  it('should show clear search button when search has no results', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 } })
    });

    renderWithProviders(<Items />);

    const searchInput = screen.getByLabelText(/search items/i);
    fireEvent.change(searchInput, { target: { value: 'test' } });

    await waitFor(() => {
      expect(screen.getByText(/no items found matching/i)).toBeInTheDocument();
      const clearButton = screen.getByLabelText(/clear search/i);
      expect(clearButton).toBeInTheDocument();
    }, { timeout: 500 });
  });

  it('should handle window resize for list height', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => createMockResponse(mockItems)
    });

    renderWithProviders(<Items />);

    await waitFor(() => {
      expect(screen.getByTestId('virtual-list')).toBeInTheDocument();
    });

    // Simulate window resize
    window.innerHeight = 600;
    fireEvent(window, new Event('resize'));

    // Component should recalculate height
    await waitFor(() => {
      expect(screen.getByTestId('virtual-list')).toBeInTheDocument();
    });
  });
});

