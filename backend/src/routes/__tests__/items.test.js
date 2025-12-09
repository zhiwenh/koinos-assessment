const request = require('supertest');
const express = require('express');
const fs = require('fs').promises;
const path = require('path');

// Mock fs.promises before requiring the router
jest.mock('fs', () => ({
  promises: {
    readFile: jest.fn(),
    writeFile: jest.fn()
  }
}));

const itemsRouter = require('../items');

// Create test app
const app = express();
app.use(express.json());
app.use('/api/items', itemsRouter);

// Error handler middleware for tests
app.use((err, req, res, next) => {
  res.status(err.status || 500).json({
    message: err.message,
    status: err.status || 500
  });
});

describe('Items Routes', () => {
  const mockItems = [
    { id: 1, name: 'Laptop Pro', category: 'Electronics', price: 2499 },
    { id: 2, name: 'Noise Cancelling Headphones', category: 'Electronics', price: 399 },
    { id: 3, name: 'Ultra-Wide Monitor', category: 'Electronics', price: 999 },
    { id: 4, name: 'Ergonomic Chair', category: 'Furniture', price: 799 },
    { id: 5, name: 'Standing Desk', category: 'Furniture', price: 1199 }
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    fs.readFile.mockResolvedValue(JSON.stringify(mockItems));
    fs.writeFile.mockResolvedValue();
  });

  describe('GET /api/items', () => {
    it('should return all items when no query params', async () => {
      const res = await request(app)
        .get('/api/items')
        .expect(200);

      expect(res.body).toHaveProperty('items');
      expect(res.body).toHaveProperty('pagination');
      expect(res.body.items).toHaveLength(5);
      expect(res.body.pagination.total).toBe(5);
    });

    it('should filter items by search query (q param)', async () => {
      const res = await request(app)
        .get('/api/items?q=laptop')
        .expect(200);

      expect(res.body.items).toHaveLength(1);
      expect(res.body.items[0].name).toBe('Laptop Pro');
    });

    it('should filter items by category in search', async () => {
      const res = await request(app)
        .get('/api/items?q=electronics')
        .expect(200);

      expect(res.body.items).toHaveLength(3);
      expect(res.body.items.every(item => item.category === 'Electronics')).toBe(true);
    });

    it('should paginate results with limit', async () => {
      const res = await request(app)
        .get('/api/items?limit=2')
        .expect(200);

      expect(res.body.items).toHaveLength(2);
      expect(res.body.pagination.limit).toBe(2);
      expect(res.body.pagination.totalPages).toBe(3);
    });

    it('should paginate results with page and limit', async () => {
      const res = await request(app)
        .get('/api/items?page=2&limit=2')
        .expect(200);

      expect(res.body.items).toHaveLength(2);
      expect(res.body.pagination.page).toBe(2);
      expect(res.body.items[0].id).toBe(3);
    });

    it('should combine search and pagination', async () => {
      const res = await request(app)
        .get('/api/items?q=electronics&page=1&limit=2')
        .expect(200);

      expect(res.body.items).toHaveLength(2);
      expect(res.body.pagination.total).toBe(3);
    });

    it('should handle empty search results', async () => {
      const res = await request(app)
        .get('/api/items?q=nonexistent')
        .expect(200);

      expect(res.body.items).toHaveLength(0);
      expect(res.body.pagination.total).toBe(0);
    });

    it('should handle empty search query (should return all items)', async () => {
      const res = await request(app)
        .get('/api/items?q=')
        .expect(200);

      expect(res.body.items).toHaveLength(5);
    });

    it('should handle whitespace-only search query', async () => {
      const res = await request(app)
        .get('/api/items?q=   ')
        .expect(200);

      expect(res.body.items).toHaveLength(5);
    });

    it('should handle page beyond available pages (return empty array)', async () => {
      const res = await request(app)
        .get('/api/items?page=100&limit=2')
        .expect(200);

      expect(res.body.items).toHaveLength(0);
      expect(res.body.pagination.page).toBe(100);
    });

    it('should handle edge cases gracefully', async () => {
      // Test that the API doesn't crash on edge cases
      const res1 = await request(app)
        .get('/api/items?page=-1&limit=2')
        .expect(200);
      
      expect(res1.body).toHaveProperty('items');
      expect(res1.body).toHaveProperty('pagination');

      const res2 = await request(app)
        .get('/api/items?limit=abc')
        .expect(200);
      
      expect(res2.body).toHaveProperty('items');
      expect(res2.body).toHaveProperty('pagination');
    });

    it('should handle file read errors', async () => {
      fs.readFile.mockRejectedValue(new Error('File not found'));

      const res = await request(app)
        .get('/api/items')
        .expect(500);

      expect(res.body).toHaveProperty('message');
    });
  });

  describe('GET /api/items/:id', () => {
    it('should return a single item by id', async () => {
      const res = await request(app)
        .get('/api/items/1')
        .expect(200);

      expect(res.body).toEqual(mockItems[0]);
      expect(res.body.id).toBe(1);
    });

    it('should return 404 for non-existent item', async () => {
      const res = await request(app)
        .get('/api/items/999')
        .expect(404);

      expect(res.body).toHaveProperty('message');
      expect(res.body.message).toContain('not found');
    });

    it('should return 404 for invalid id format', async () => {
      const res = await request(app)
        .get('/api/items/abc')
        .expect(404);

      // parseInt('abc') returns NaN, so no match found
      expect(res.body.message).toContain('not found');
    });

    it('should handle file read errors', async () => {
      fs.readFile.mockRejectedValue(new Error('File not found'));

      const res = await request(app)
        .get('/api/items/1')
        .expect(500);
    });
  });

  describe('POST /api/items', () => {
    it('should create a new item with valid payload', async () => {
      const newItem = {
        name: 'New Item',
        category: 'Test',
        price: 100
      };

      const res = await request(app)
        .post('/api/items')
        .send(newItem)
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(res.body.name).toBe(newItem.name);
      expect(res.body.category).toBe(newItem.category);
      expect(res.body.price).toBe(newItem.price);
      expect(fs.writeFile).toHaveBeenCalled();
    });

    it('should return 400 for missing name', async () => {
      const invalidItem = {
        category: 'Test',
        price: 100
      };

      const res = await request(app)
        .post('/api/items')
        .send(invalidItem)
        .expect(400);

      expect(res.body.message).toContain('Invalid payload');
    });

    it('should return 400 for missing category', async () => {
      const invalidItem = {
        name: 'Test Item',
        price: 100
      };

      const res = await request(app)
        .post('/api/items')
        .send(invalidItem)
        .expect(400);
    });

    it('should return 400 for missing price', async () => {
      const invalidItem = {
        name: 'Test Item',
        category: 'Test'
      };

      const res = await request(app)
        .post('/api/items')
        .send(invalidItem)
        .expect(400);
    });

    it('should return 400 for non-number price', async () => {
      const invalidItem = {
        name: 'Test Item',
        category: 'Test',
        price: 'not a number'
      };

      const res = await request(app)
        .post('/api/items')
        .send(invalidItem)
        .expect(400);
    });

    it('should return 400 for empty name string', async () => {
      const invalidItem = {
        name: '',
        category: 'Test',
        price: 100
      };

      const res = await request(app)
        .post('/api/items')
        .send(invalidItem)
        .expect(400);
    });

    it('should return 400 for empty category string', async () => {
      const invalidItem = {
        name: 'Test Item',
        category: '',
        price: 100
      };

      const res = await request(app)
        .post('/api/items')
        .send(invalidItem)
        .expect(400);
    });

    it('should accept negative price (validation only checks type, not range)', async () => {
      const item = {
        name: 'Test Item',
        category: 'Test',
        price: -100
      };

      const res = await request(app)
        .post('/api/items')
        .send(item)
        .expect(201);

      // Current validation only checks if price is a number, not if it's positive
      expect(res.body.price).toBe(-100);
    });

    it('should handle file read errors during POST', async () => {
      fs.readFile.mockRejectedValue(new Error('File not found'));

      const newItem = {
        name: 'New Item',
        category: 'Test',
        price: 100
      };

      const res = await request(app)
        .post('/api/items')
        .send(newItem)
        .expect(500);
    });

    it('should handle file write errors', async () => {
      fs.writeFile.mockRejectedValue(new Error('Write failed'));

      const newItem = {
        name: 'New Item',
        category: 'Test',
        price: 100
      };

      const res = await request(app)
        .post('/api/items')
        .send(newItem)
        .expect(500);
    });
  });
});

