const express = require('express');
const fs = require('fs').promises;
const fsWatch = require('fs');
const path = require('path');
const router = express.Router();
const { mean } = require('../utils/stats');
const DATA_PATH = path.join(__dirname, '../../data/items.json');

// Cache for stats with TTL
let statsCache = null;
let cacheTimestamp = null;
const CACHE_TTL_MS = 5000; // 5 seconds cache TTL

// Watch file for changes and invalidate cache
fsWatch.watchFile(DATA_PATH, (curr, prev) => {
  if (curr.mtime !== prev.mtime) {
    statsCache = null;
    cacheTimestamp = null;
  }
});

// Calculate stats from items array
function calculateStats(items) {
  if (items.length === 0) {
    return {
      total: 0,
      averagePrice: 0,
      minPrice: 0,
      maxPrice: 0
    };
  }

  const prices = items.map(item => item.price);
  return {
    total: items.length,
    averagePrice: mean(prices),
    minPrice: Math.min(...prices),
    maxPrice: Math.max(...prices)
  };
}

// GET /api/stats
router.get('/', async (req, res, next) => {
  try {
    const now = Date.now();
    
    // Return cached stats if valid
    if (statsCache && cacheTimestamp && (now - cacheTimestamp) < CACHE_TTL_MS) {
      return res.json(statsCache);
    }

    // Recalculate stats
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    const items = JSON.parse(raw);
    statsCache = calculateStats(items);
    cacheTimestamp = now;

    res.json(statsCache);
  } catch (err) {
    next(err);
  }
});

module.exports = router;