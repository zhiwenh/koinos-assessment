import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';

function ItemDetail() {
  const { id } = useParams();
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    setLoading(true);
    setError(null);

    const fetchItem = async () => {
      try {
        const res = await fetch(`http://localhost:3001/api/items/${id}`);
        if (!res.ok) {
          throw new Error('Item not found');
        }
        const data = await res.json();
        if (isMountedRef.current) {
          setItem(data);
          setLoading(false);
        }
      } catch (err) {
        if (isMountedRef.current) {
          setError(err.message);
          setLoading(false);
        }
      }
    };

    fetchItem();

    return () => {
      isMountedRef.current = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="item-detail-container">
        <div className="skeleton skeleton-back-link"></div>
        <div className="item-detail-card">
          <div className="skeleton skeleton-detail-title"></div>
          <div className="item-detail-info">
            <div className="skeleton skeleton-detail-line"></div>
            <div className="skeleton skeleton-detail-line"></div>
            <div className="skeleton skeleton-detail-price"></div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="item-detail-container">
        <div className="error-container" role="alert">
          <p>Error: {error || 'Item not found'}</p>
          <Link to="/" className="pagination-button" style={{ display: 'inline-block', textDecoration: 'none', marginTop: '1rem' }}>
            Back to Items
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="item-detail-container">
      <nav aria-label="Breadcrumb">
        <Link 
          to="/" 
          className="back-link"
          aria-label="Back to items list"
        >
          <span aria-hidden="true">←</span> Back to Items
        </Link>
      </nav>
      <article className="item-detail-card">
        <header>
          <h1>{item.name}</h1>
        </header>
        <div className="item-detail-info">
          <dl>
            <dt className="sr-only">Category</dt>
            <dd>
              <span className="item-category">{item.category}</span>
            </dd>
            <dt className="sr-only">Price</dt>
            <dd className="item-detail-price">
              ${item.price.toLocaleString()}
            </dd>
          </dl>
        </div>
      </article>
    </div>
  );
}

export default ItemDetail;