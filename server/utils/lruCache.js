const { LRUCache } = require('lru-cache');

const options = {
    max: 500, // Max 500 directory listings
    ttl: 1000 * 60 * 5, // 5 min TTL
    allowStale: false,
    updateAgeOnGet: true,
};

const cache = new LRUCache(options);

module.exports = cache;
