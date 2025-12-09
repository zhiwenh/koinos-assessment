import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useData } from '../state/DataContext';
import { Link } from 'react-router-dom';
import { FixedSizeList as List } from 'react-window';

function Items() {
  const { items, pagination, loading, error, fetchItems } = useData();
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [listHeight, setListHeight] = useState(600);
  const abortControllerRef = useRef(null);
  const listContainerRef = useRef(null);

  // Reset to page 1 when search query changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  // Sync currentPage with pagination.page when pagination changes
  useEffect(() => {
    if (pagination?.page && pagination.page !== currentPage) {
      setCurrentPage(pagination.page);
    }
  }, [pagination?.page]);

  // Calculate responsive list height based on viewport
  useEffect(() => {
    const calculateHeight = () => {
      // Account for header, search, and pagination space
      const headerHeight = 200; // Approximate height of header + search
      const paginationHeight = pagination && pagination.totalPages > 1 ? 100 : 0;
      const availableHeight = window.innerHeight - headerHeight - paginationHeight - 100; // 100px padding
      setListHeight(Math.max(400, Math.min(800, availableHeight))); // Min 400px, max 800px
    };

    calculateHeight();
    window.addEventListener('resize', calculateHeight);
    return () => window.removeEventListener('resize', calculateHeight);
  }, [searchQuery, pagination]);

  // Debounced search and page changes with proper cleanup
  useEffect(() => {
    // Create new AbortController for this effect
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;
    let isMounted = true;
    
    const loadData = async () => {
      try {
        // Always paginate with 10 items per page
        const params = {
          page: currentPage,
          limit: 10,
          q: searchQuery || ''
        };
        
        await fetchItems(params, signal);
        
        // Only proceed if component is still mounted and request wasn't aborted
        if (!isMounted || signal.aborted) return;
      } catch (err) {
        // Ignore abort errors
        if (err.name === 'AbortError' || signal.aborted) return;
        
        // Only log if component is still mounted
        if (isMounted) {
          console.error('Failed to fetch items:', err);
        }
      }
    };

    const timeoutId = setTimeout(() => {
      if (!signal.aborted) {
        loadData();
      }
    }, searchQuery ? 300 : 0); // No delay for initial load or page changes, only for search

    // Cleanup: abort fetch and prevent state updates after unmount
    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [currentPage, searchQuery, fetchItems]);

  const handlePageChange = useCallback((newPage) => {
    setCurrentPage(newPage);
    // fetchItems will be called by useEffect when currentPage changes
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Generate page numbers for page selector
  const getPageNumbers = () => {
    if (!pagination || pagination.totalPages <= 1) return [];
    
    const totalPages = pagination.totalPages;
    const current = pagination.page;
    const pages = [];
    
    // Always show first page
    if (totalPages <= 7) {
      // Show all pages if 7 or fewer
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      // Show first page
      pages.push(1);
      
      if (current > 3) {
        pages.push('...');
      }
      
      // Show pages around current
      const start = Math.max(2, current - 1);
      const end = Math.min(totalPages - 1, current + 1);
      
      for (let i = start; i <= end; i++) {
        pages.push(i);
      }
      
      if (current < totalPages - 2) {
        pages.push('...');
      }
      
      // Show last page
      pages.push(totalPages);
    }
    
    return pages;
  };

  // Row component for virtualization - memoized to prevent unnecessary re-renders
  const Row = React.useCallback(({ index, style }) => {
    const item = items[index];
    if (!item) return null;

    return (
      <div style={style}>
        <div className="item-row">
          <Link to={`/items/${item.id}`} className="item-link">
            <div className="item-content">
              <h3 className="item-name">{item.name}</h3>
              <div className="item-meta">
                <span className="item-category">{item.category}</span>
                <span className="item-price">${item.price.toLocaleString()}</span>
              </div>
            </div>
          </Link>
        </div>
      </div>
    );
  }, [items]);

  // Skeleton loader component for items
  const SkeletonRow = ({ style }) => (
    <div style={style}>
      <div className="item-row skeleton-row">
        <div className="item-link">
          <div className="item-content">
            <div className="skeleton skeleton-title"></div>
            <div className="item-meta">
              <div className="skeleton skeleton-badge"></div>
              <div className="skeleton skeleton-price"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (loading && items.length === 0) {
    return (
      <div className="items-container">
        <div className="items-header">
          <h1>Items</h1>
          <div className="search-container">
            <div className="skeleton skeleton-search"></div>
            <span className="loading-indicator" aria-live="polite" aria-atomic="true">
              Loading...
            </span>
          </div>
        </div>
        <div className="items-list-container">
          <List
            height={listHeight}
            itemCount={10}
            itemSize={80}
            width="100%"
          >
            {SkeletonRow}
          </List>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="items-container">
        <div className="error-container" role="alert">
          <p>Error: {error}</p>
          <button onClick={() => {
            const params = {
              page: 1,
              limit: 10,
              q: searchQuery || ''
            };
            fetchItems(params);
          }}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="items-container">
      <div className="items-header">
        <h1>Items</h1>
        <div className="search-container">
          <input
            type="text"
            placeholder="Search items..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
            aria-label="Search items by name or category"
            aria-describedby="search-description"
            autoComplete="off"
          />
          <span id="search-description" className="sr-only">
            Search through items by name or category
          </span>
          {loading && (
            <span 
              className="loading-indicator" 
              aria-live="polite" 
              aria-atomic="true"
            >
              <span className="spinner-small" aria-hidden="true"></span>
              Loading...
            </span>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="empty-state" role="status" aria-live="polite">
          <div className="empty-state-icon" aria-hidden="true">📦</div>
          <p>
            {searchQuery 
              ? `No items found matching "${searchQuery}"`
              : 'No items available'
            }
          </p>
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="clear-search-button"
              aria-label="Clear search"
            >
              Clear search
            </button>
          )}
        </div>
      ) : (
        <>
          <div 
            className="items-list-container" 
            ref={listContainerRef}
            role="list"
            aria-label="Items list"
          >
            {loading && items.length > 0 && (
              <div className="loading-overlay" aria-live="polite" aria-atomic="true">
                <span className="sr-only">Loading more items</span>
              </div>
            )}
            <div style={{ padding: '2rem 0' }}>
              <List
                height={listHeight}
                itemCount={items.length}
                itemSize={80}
                width="100%"
                overscanCount={5} // Render 5 extra items outside viewport for smoother scrolling
                role="list"
              >
                {Row}
              </List>
            </div>
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="pagination" role="navigation" aria-label="Pagination">
              <button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1 || loading}
                className="pagination-button"
                aria-label="Previous page"
              >
                Previous
              </button>
              
              <div className="page-selector">
                {getPageNumbers().map((page, index) => {
                  if (page === '...') {
                    return (
                      <span key={`ellipsis-${index}`} className="pagination-ellipsis">
                        ...
                      </span>
                    );
                  }
                  const isActive = page === pagination.page;
                  return (
                    <button
                      key={page}
                      onClick={() => handlePageChange(page)}
                      disabled={loading}
                      className={`page-number ${isActive ? 'active' : ''}`}
                      aria-label={`Go to page ${page}`}
                      aria-current={isActive ? 'page' : undefined}
                    >
                      {page}
                    </button>
                  );
                })}
              </div>
              
              <button
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage >= pagination.totalPages || loading}
                className="pagination-button"
                aria-label="Next page"
              >
                Next
              </button>
              
              <span className="pagination-info" aria-live="polite">
                <span aria-label={`Total items ${pagination.total}`}>{pagination.total}</span> total
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default Items;