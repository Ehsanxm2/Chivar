const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// Database setup
const db = new sqlite3.Database('./game.db');

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use(limiter);

// Authentication middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }
    req.user = user;
    next();
  });
};

// Initialize database tables
const initDatabase = () => {
  db.serialize(() => {
    // Users table
    db.run(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Game state table
    db.run(`CREATE TABLE IF NOT EXISTS game_state (
      user_id INTEGER PRIMARY KEY,
      money INTEGER DEFAULT 1000,
      hay INTEGER DEFAULT 50,
      health INTEGER DEFAULT 100,
      sheep_count INTEGER DEFAULT 1,
      last_fed DATETIME,
      last_health_check DATETIME,
      last_age_update DATETIME,
      FOREIGN KEY (user_id) REFERENCES users (id)
    )`);

    // Sheep table
    db.run(`CREATE TABLE IF NOT EXISTS sheep (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      name TEXT DEFAULT 'Sheep',
      health INTEGER DEFAULT 100,
      hunger INTEGER DEFAULT 0,
      happiness INTEGER DEFAULT 100,
      age INTEGER DEFAULT 0,
      last_age_update DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users (id)
    )`);

    // Shop items table
    db.run(`CREATE TABLE IF NOT EXISTS shop_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      price INTEGER NOT NULL,
      effect_value INTEGER NOT NULL,
      description TEXT
    )`);

    // User inventory table
    db.run(`CREATE TABLE IF NOT EXISTS user_inventory (
      user_id INTEGER,
      item_id INTEGER,
      quantity INTEGER DEFAULT 0,
      PRIMARY KEY (user_id, item_id),
      FOREIGN KEY (user_id) REFERENCES users (id),
      FOREIGN KEY (item_id) REFERENCES shop_items (id)
    )`);

    // Insert default shop items
    db.run(`INSERT OR IGNORE INTO shop_items (name, type, price, effect_value, description) VALUES
      ('Hay', 'food', 10, 20, 'Basic food for sheep'),
      ('Premium Hay', 'food', 25, 50, 'High-quality food for sheep'),
      ('Medicine', 'health', 50, 30, 'Restores sheep health'),
      ('Vitamin', 'health', 100, 80, 'Boosts sheep health significantly'),
      ('Toy', 'happiness', 15, 20, 'Increases sheep happiness'),
      ('Luxury Toy', 'happiness', 40, 50, 'Premium toy for maximum happiness')
    `);
  });
};

// Initialize database
initDatabase();

// Routes

// User registration
app.post('/api/register', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    
    db.run('INSERT INTO users (username, password) VALUES (?, ?)', 
      [username, hashedPassword], 
      function(err) {
        if (err) {
          if (err.message.includes('UNIQUE constraint failed')) {
            return res.status(400).json({ error: 'Username already exists' });
          }
          return res.status(500).json({ error: 'Database error' });
        }

        const userId = this.lastID;
        
        // Initialize game state for new user
        db.run('INSERT INTO game_state (user_id) VALUES (?)', [userId]);
        
        // Create initial sheep with explicit age 0
        db.run('INSERT INTO sheep (user_id, age) VALUES (?, 0)', [userId]);

        const token = jwt.sign({ userId, username }, JWT_SECRET, { expiresIn: '24h' });
        res.json({ token, userId, username });
      }
    );
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// User login
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  db.get('SELECT * FROM users WHERE username = ?', [username], async (err, user) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ userId: user.id, username: user.username }, JWT_SECRET, { expiresIn: '24h' });
    res.json({ token, userId: user.id, username: user.username });
  });
});

// Get game state
app.get('/api/game-state', authenticateToken, (req, res) => {
  db.get(`
    SELECT gs.*, u.username 
    FROM game_state gs 
    JOIN users u ON gs.user_id = u.id 
    WHERE gs.user_id = ?
  `, [req.user.userId], (err, gameState) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (!gameState) {
      return res.status(404).json({ error: 'Game state not found' });
    }

    res.json(gameState);
  });
});

// Get user's sheep
app.get('/api/sheep', authenticateToken, (req, res) => {
  db.all('SELECT * FROM sheep WHERE user_id = ?', [req.user.userId], (err, sheep) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(sheep);
  });
});

// Feed sheep
app.post('/api/feed-sheep', authenticateToken, (req, res) => {
  const { sheepId } = req.body;
  
  db.get('SELECT * FROM game_state WHERE user_id = ?', [req.user.userId], (err, gameState) => {
    if (err || !gameState) {
      return res.status(500).json({ error: 'Game state not found' });
    }

    if (gameState.hay < 1) {
      return res.status(400).json({ error: 'Not enough hay' });
    }

    db.run('UPDATE game_state SET hay = hay - 1 WHERE user_id = ?', [req.user.userId], (err) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      db.run(`
        UPDATE sheep 
        SET hunger = MAX(0, hunger - 20), 
            health = MIN(100, health + 5),
            happiness = MIN(100, happiness + 10)
        WHERE id = ? AND user_id = ?
      `, [sheepId, req.user.userId], (err) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }

        res.json({ message: 'Sheep fed successfully' });
      });
    });
  });
});

// Get shop items
app.get('/api/shop', authenticateToken, (req, res) => {
  db.all('SELECT * FROM shop_items', (err, items) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(items);
  });
});

// Buy item from shop
app.post('/api/buy-item', authenticateToken, (req, res) => {
  const { itemId, quantity = 1 } = req.body;

  db.get('SELECT * FROM shop_items WHERE id = ?', [itemId], (err, item) => {
    if (err || !item) {
      return res.status(404).json({ error: 'Item not found' });
    }

    db.get('SELECT * FROM game_state WHERE user_id = ?', [req.user.userId], (err, gameState) => {
      if (err || !gameState) {
        return res.status(500).json({ error: 'Game state not found' });
      }

      const totalCost = item.price * quantity;
      if (gameState.money < totalCost) {
        return res.status(400).json({ error: 'Not enough money' });
      }

      // Update money
      db.run('UPDATE game_state SET money = money - ? WHERE user_id = ?', 
        [totalCost, req.user.userId], (err) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }

        // Add item to inventory
        db.run(`
          INSERT INTO user_inventory (user_id, item_id, quantity) 
          VALUES (?, ?, ?) 
          ON CONFLICT(user_id, item_id) 
          DO UPDATE SET quantity = quantity + ?
        `, [req.user.userId, itemId, quantity, quantity], (err) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }

          res.json({ message: 'Item purchased successfully' });
        });
      });
    });
  });
});

// Get user inventory
app.get('/api/inventory', authenticateToken, (req, res) => {
  db.all(`
    SELECT ui.*, si.name, si.type, si.description 
    FROM user_inventory ui 
    JOIN shop_items si ON ui.item_id = si.id 
    WHERE ui.user_id = ? AND ui.quantity > 0
  `, [req.user.userId], (err, inventory) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(inventory);
  });
});

// Use item on sheep
app.post('/api/use-item', authenticateToken, (req, res) => {
  const { itemId, sheepId } = req.body;

  db.get('SELECT * FROM shop_items WHERE id = ?', [itemId], (err, item) => {
    if (err || !item) {
      return res.status(404).json({ error: 'Item not found' });
    }

    db.get('SELECT * FROM user_inventory WHERE user_id = ? AND item_id = ?', 
      [req.user.userId, itemId], (err, inventory) => {
      if (err || !inventory || inventory.quantity < 1) {
        return res.status(400).json({ error: 'Item not available' });
      }

      // Use item
      db.run('UPDATE user_inventory SET quantity = quantity - 1 WHERE user_id = ? AND item_id = ?', 
        [req.user.userId, itemId], (err) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }

        // Apply item effect
        let updateQuery = '';
        switch (item.type) {
          case 'food':
            updateQuery = 'hunger = MAX(0, hunger - ?), health = MIN(100, health + ?)';
            break;
          case 'health':
            updateQuery = 'health = MIN(100, health + ?)';
            break;
          case 'happiness':
            updateQuery = 'happiness = MIN(100, happiness + ?)';
            break;
          default:
            return res.status(400).json({ error: 'Invalid item type' });
        }

        db.run(`UPDATE sheep SET ${updateQuery} WHERE id = ? AND user_id = ?`, 
          [item.effect_value, sheepId, req.user.userId], (err) => {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }

          res.json({ message: 'Item used successfully' });
        });
      });
    });
  });
});

// Sell sheep
app.post('/api/sell-sheep', authenticateToken, (req, res) => {
  const { sheepId } = req.body;

  db.get('SELECT * FROM sheep WHERE id = ? AND user_id = ?', [sheepId, req.user.userId], (err, sheep) => {
    if (err || !sheep) {
      return res.status(404).json({ error: 'Sheep not found' });
    }

    const sellPrice = 100 + (sheep.health * 2) + (sheep.happiness * 1.5);

    db.run('DELETE FROM sheep WHERE id = ? AND user_id = ?', [sheepId, req.user.userId], (err) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      db.run('UPDATE game_state SET money = money + ? WHERE user_id = ?', 
        [Math.floor(sellPrice), req.user.userId], (err) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }

        res.json({ message: 'Sheep sold successfully', price: Math.floor(sellPrice) });
      });
    });
  });
});

// Buy new sheep
app.post('/api/buy-sheep', authenticateToken, (req, res) => {
  const sheepPrice = 500;

  db.get('SELECT * FROM game_state WHERE user_id = ?', [req.user.userId], (err, gameState) => {
    if (err || !gameState) {
      return res.status(500).json({ error: 'Game state not found' });
    }

    if (gameState.money < sheepPrice) {
      return res.status(400).json({ error: 'Not enough money' });
    }

    db.run('UPDATE game_state SET money = money - ? WHERE user_id = ?', 
      [sheepPrice, req.user.userId], (err) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      // Create new sheep with explicit age 0
      db.run('INSERT INTO sheep (user_id, age) VALUES (?, 0)', [req.user.userId], (err) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }

        res.json({ message: 'Sheep purchased successfully' });
      });
    });
  });
});

// Update sheep age and stats every 24 hours
const updateSheepAge = () => {
  const now = new Date();
  const twentyFourHoursAgo = new Date(now.getTime() - (24 * 60 * 60 * 1000));

  db.all('SELECT * FROM sheep', (err, allSheep) => {
    if (err) return;

    allSheep.forEach(sheep => {
      // Check if 24 hours have passed since last age update
      const lastUpdate = new Date(sheep.last_age_update);
      const hoursSinceUpdate = (now - lastUpdate) / (1000 * 60 * 60);

      if (hoursSinceUpdate >= 24) {
        // Update hunger and other stats every minute (existing logic)
        const newHunger = Math.min(100, sheep.hunger + 1);
        const newHealth = Math.max(0, sheep.health - (newHunger > 80 ? 2 : 0));
        const newHappiness = Math.max(0, sheep.happiness - (newHunger > 60 ? 1 : 0));
        
        // Increment age by 1 day, but cap at 180 days
        const newAge = Math.min(180, sheep.age + 1);

        db.run(`
          UPDATE sheep 
          SET hunger = ?, 
              health = ?, 
              happiness = ?, 
              age = ?,
              last_age_update = CURRENT_TIMESTAMP
          WHERE id = ?
        `, [newHunger, newHealth, newHappiness, newAge, sheep.id]);
      } else {
        // Just update stats without aging
        const newHunger = Math.min(100, sheep.hunger + 1);
        const newHealth = Math.max(0, sheep.health - (newHunger > 80 ? 2 : 0));
        const newHappiness = Math.max(0, sheep.happiness - (newHunger > 60 ? 1 : 0));

        db.run(`
          UPDATE sheep 
          SET hunger = ?, 
              health = ?, 
              happiness = ?
          WHERE id = ?
        `, [newHunger, newHealth, newHappiness, sheep.id]);
      }
    });
  });
};

// Game loop - update sheep stats every minute, age every 24 hours
setInterval(() => {
  updateSheepAge();
}, 60000); // Check every minute

// Serve the main HTML file
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`API available at http://localhost:${PORT}/api`);
}); 