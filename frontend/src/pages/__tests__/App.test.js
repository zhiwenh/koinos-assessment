import React from 'react';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import App from '../App';

// Mock child components to isolate App tests
jest.mock('../Items', () => {
  return function MockItems() {
    return <div>Items Component</div>;
  };
});

jest.mock('../ItemDetail', () => {
  return function MockItemDetail() {
    return <div>ItemDetail Component</div>;
  };
});

describe('App Component', () => {
  it('should render navigation', () => {
    render(
      <BrowserRouter>
        <App />
      </BrowserRouter>
    );

    expect(screen.getByRole('navigation')).toBeInTheDocument();
    expect(screen.getByLabelText(/main navigation/i)).toBeInTheDocument();
  });

  it('should render navigation link', () => {
    render(
      <BrowserRouter>
        <App />
      </BrowserRouter>
    );

    const itemsLink = screen.getByLabelText(/go to items list/i);
    expect(itemsLink).toBeInTheDocument();
    expect(itemsLink).toHaveAttribute('href', '/');
  });

  it('should render main content area', () => {
    render(
      <BrowserRouter>
        <App />
      </BrowserRouter>
    );

    expect(screen.getByRole('main')).toBeInTheDocument();
  });

  it('should render Items component on root route', () => {
    render(
      <BrowserRouter>
        <App />
      </BrowserRouter>
    );

    expect(screen.getByText('Items Component')).toBeInTheDocument();
  });
});

