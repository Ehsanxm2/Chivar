// API Configuration
const API_BASE_URL = 'http://localhost:3000/api';
let authToken = localStorage.getItem('authToken');
let currentUser = null;
let gameState = null;
let userSheep = [];
let shopItems = [];
let userInventory = [];

// Hay feeding variables
let lastFeedTime = localStorage.getItem('lastFeedTime') ? new Date(localStorage.getItem('lastFeedTime')) : null;
let isOnCooldown = false;
let cooldownInterval = null;

// API Helper Functions
const apiCall = async (endpoint, options = {}) => {
  const url = `${API_BASE_URL}${endpoint}`;
  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...(authToken && { 'Authorization': `Bearer ${authToken}` }),
      ...options.headers
    },
    ...options
  };

  try {
    const response = await fetch(url, config);
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'API request failed');
    }
    
    return data;
  } catch (error) {
    console.error('API Error:', error);
    throw error;
  }
};

// Authentication Functions
const register = async (username, password) => {
  const data = await apiCall('/register', {
    method: 'POST',
    body: JSON.stringify({ username, password })
  });
  
  authToken = data.token;
  currentUser = { id: data.userId, username: data.username };
  localStorage.setItem('authToken', authToken);
  return data;
};

const login = async (username, password) => {
  const data = await apiCall('/login', {
    method: 'POST',
    body: JSON.stringify({ username, password })
  });
  
  authToken = data.token;
  currentUser = { id: data.userId, username: data.username };
  localStorage.setItem('authToken', authToken);
  return data;
};

const logout = () => {
  authToken = null;
  currentUser = null;
  gameState = null;
  userSheep = [];
  shopItems = [];
  userInventory = [];
  localStorage.removeItem('authToken');
  showLoginForm();
};

// Game State Functions
const loadGameState = async () => {
  try {
    gameState = await apiCall('/game-state');
    updateGameUI();
  } catch (error) {
    console.error('Failed to load game state:', error);
  }
};

const loadSheep = async () => {
  try {
    userSheep = await apiCall('/sheep');
    updateSheepUI();
  } catch (error) {
    console.error('Failed to load sheep:', error);
  }
};

const loadShopItems = async () => {
  try {
    shopItems = await apiCall('/shop');
    updateShopUI();
  } catch (error) {
    console.error('Failed to load shop items:', error);
  }
};

const loadInventory = async () => {
  try {
    userInventory = await apiCall('/inventory');
    updateInventoryUI();
  } catch (error) {
    console.error('Failed to load inventory:', error);
  }
};

// Game Actions
const feedSheep = async (sheepId) => {
  try {
    await apiCall('/feed-sheep', {
      method: 'POST',
      body: JSON.stringify({ sheepId })
    });
    await loadGameState();
    await loadSheep();
    showNotification('Sheep fed successfully!', 'success');
  } catch (error) {
    showNotification(error.message, 'error');
  }
};

const buyItem = async (itemId, quantity = 1) => {
  try {
    await apiCall('/buy-item', {
      method: 'POST',
      body: JSON.stringify({ itemId, quantity })
    });
    await loadGameState();
    await loadInventory();
    showNotification('Item purchased successfully!', 'success');
  } catch (error) {
    showNotification(error.message, 'error');
  }
};

const useItem = async (itemId, sheepId) => {
  try {
    await apiCall('/use-item', {
      method: 'POST',
      body: JSON.stringify({ itemId, sheepId })
    });
    await loadSheep();
    await loadInventory();
    showNotification('Item used successfully!', 'success');
  } catch (error) {
    showNotification(error.message, 'error');
  }
};

const sellSheep = async (sheepId) => {
  try {
    const result = await apiCall('/sell-sheep', {
      method: 'POST',
      body: JSON.stringify({ sheepId })
    });
    await loadGameState();
    await loadSheep();
    showNotification(`Sheep sold for $${result.price}!`, 'success');
  } catch (error) {
    showNotification(error.message, 'error');
  }
};

const buySheep = async () => {
  try {
    await apiCall('/buy-sheep', {
      method: 'POST'
    });
    await loadGameState();
    await loadSheep();
    showNotification('New sheep purchased!', 'success');
  } catch (error) {
    showNotification(error.message, 'error');
  }
};

// Hay Feeding Functions
const checkCooldown = () => {
  if (!lastFeedTime) {
    isOnCooldown = false;
    return false;
  }

  const now = new Date();
  const timeDiff = now - lastFeedTime;
  const hoursDiff = timeDiff / (1000 * 60 * 60);
  
  isOnCooldown = hoursDiff < 24;
  return isOnCooldown;
};

const updateCooldownDisplay = () => {
  const hayStack = document.getElementById('hay-stack');
  const cooldownElement = document.getElementById('hay-cooldown');
  
  if (!hayStack || !cooldownElement) return;

  if (isOnCooldown) {
    hayStack.classList.add('on-cooldown');
    
    const now = new Date();
    const timeDiff = now - lastFeedTime;
    const hoursDiff = timeDiff / (1000 * 60 * 60);
    const remainingHours = Math.max(0, 24 - hoursDiff);
    const remainingMinutes = Math.floor((remainingHours % 1) * 60);
    
    cooldownElement.textContent = `${Math.floor(remainingHours)}h ${remainingMinutes}m`;
  } else {
    hayStack.classList.remove('on-cooldown');
    cooldownElement.textContent = '';
  }
};

const startCooldownTimer = () => {
  if (cooldownInterval) {
    clearInterval(cooldownInterval);
  }
  
  cooldownInterval = setInterval(() => {
    const wasOnCooldown = isOnCooldown;
    checkCooldown();
    updateCooldownDisplay();
    
    if (wasOnCooldown && !isOnCooldown) {
      showNotification('Hay is ready to feed again!', 'success');
    }
  }, 60000); // Check every minute
};

const handleHayFeed = async () => {
  if (isOnCooldown) {
    showNotification('You can only feed once every 24 hours!', 'error');
    return;
  }

  if (userSheep.length === 0) {
    showNotification('No sheep to feed!', 'error');
    return;
  }

  try {
    // Feed the first sheep (you can modify this to feed specific sheep)
    await feedSheep(userSheep[0].id);
    
    // Set cooldown
    lastFeedTime = new Date();
    localStorage.setItem('lastFeedTime', lastFeedTime.toISOString());
    isOnCooldown = true;
    updateCooldownDisplay();
    startCooldownTimer();
    
    showNotification('Sheep fed with hay! Come back in 24 hours for the next feeding.', 'success');
  } catch (error) {
    showNotification(error.message, 'error');
  }
};

// Drag and Drop Functions
const initDragAndDrop = () => {
  const hayStack = document.getElementById('hay-stack');
  const sheep = document.getElementById('sheep');
  
  if (!hayStack || !sheep) return;

  let isDragging = false;
  let dragOffset = { x: 0, y: 0 };

  hayStack.addEventListener('dragstart', (e) => {
    if (isOnCooldown) {
      e.preventDefault();
      return;
    }
    
    isDragging = true;
    hayStack.classList.add('dragging');
    
    const rect = hayStack.getBoundingClientRect();
    dragOffset.x = e.clientX - rect.left;
    dragOffset.y = e.clientY - rect.top;
    
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', '');
  });

  hayStack.addEventListener('dragend', (e) => {
    isDragging = false;
    hayStack.classList.remove('dragging');
    sheep.classList.remove('drop-target');
  });

  sheep.addEventListener('dragover', (e) => {
    if (isOnCooldown) return;
    
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    sheep.classList.add('drop-target');
  });

  sheep.addEventListener('dragleave', (e) => {
    sheep.classList.remove('drop-target');
  });

  sheep.addEventListener('drop', (e) => {
    e.preventDefault();
    sheep.classList.remove('drop-target');
    
    if (isOnCooldown) {
      showNotification('You can only feed once every 24 hours!', 'error');
      return;
    }
    
    handleHayFeed();
  });

  // Touch events for mobile
  hayStack.addEventListener('touchstart', (e) => {
    if (isOnCooldown) {
      e.preventDefault();
      return;
    }
    
    isDragging = true;
    hayStack.classList.add('dragging');
  });

  hayStack.addEventListener('touchend', (e) => {
    if (!isDragging) return;
    
    isDragging = false;
    hayStack.classList.remove('dragging');
    
    // Check if touch ended over sheep
    const touch = e.changedTouches[0];
    const sheepRect = sheep.getBoundingClientRect();
    
    if (touch.clientX >= sheepRect.left && 
        touch.clientX <= sheepRect.right && 
        touch.clientY >= sheepRect.top && 
        touch.clientY <= sheepRect.bottom) {
      handleHayFeed();
    }
  });
};

// Helper function to format age display
const formatAge = (age) => {
  if (age >= 180) {
    return `${age} days (MAX)`;
  }
  return `${age} days`;
};

// Helper function to get age color
const getAgeColor = (age) => {
  if (age >= 180) {
    return '#ff6b6b'; // Red for max age
  } else if (age >= 150) {
    return '#ffa726'; // Orange for old age
  } else if (age >= 100) {
    return '#ffd54f'; // Yellow for mature age
  } else if (age >= 50) {
    return '#81c784'; // Light green for adult age
  } else {
    return '#4caf50'; // Green for young age
  }
};

// UI Update Functions
const updateGameUI = () => {
  if (!gameState) return;
  
  // Update progress bars
  const healthProgress = document.getElementById('health-progress');
  const hayProgress = document.getElementById('hay-progress');
  
  if (healthProgress) {
    healthProgress.style.height = `${gameState.health}%`;
  }
  
  if (hayProgress) {
    hayProgress.style.height = `${Math.min(100, (gameState.hay / 50) * 100)}%`;
  }
  
  // Update money display
  const moneyDisplay = document.getElementById('money-display');
  if (moneyDisplay) {
    moneyDisplay.textContent = `$${gameState.money}`;
  }

  // Update username display
  const usernameDisplay = document.getElementById('username-display');
  if (usernameDisplay && currentUser) {
    usernameDisplay.textContent = currentUser.username;
  }
};

const updateSheepUI = () => {
  const sheepContainer = document.getElementById('sheep-container');
  if (!sheepContainer) return;
  
  sheepContainer.innerHTML = '';
  
  userSheep.forEach(sheep => {
    const ageColor = getAgeColor(sheep.age);
    const ageText = formatAge(sheep.age);
    
    const sheepElement = document.createElement('div');
    sheepElement.className = 'sheep-item';
    sheepElement.innerHTML = `
      <div class="sheep-info">
        <h3>${sheep.name}</h3>
        <div class="sheep-stats">
          <div class="stat">
            <span>Health: ${sheep.health}%</span>
            <div class="progress-bar">
              <div class="progress" style="width: ${sheep.health}%"></div>
            </div>
          </div>
          <div class="stat">
            <span>Hunger: ${sheep.hunger}%</span>
            <div class="progress-bar">
              <div class="progress" style="width: ${sheep.hunger}%"></div>
            </div>
          </div>
          <div class="stat">
            <span>Happiness: ${sheep.happiness}%</span>
            <div class="progress-bar">
              <div class="progress" style="width: ${sheep.happiness}%"></div>
            </div>
          </div>
          <div class="stat">
            <span style="color: ${ageColor}; font-weight: bold;">Age: ${ageText}</span>
            <div class="progress-bar">
              <div class="progress" style="width: ${(sheep.age / 180) * 100}%; background: ${ageColor};"></div>
            </div>
          </div>
        </div>
        <div class="sheep-actions">
          <button onclick="feedSheep(${sheep.id})" class="action-btn">Feed</button>
          <button onclick="sellSheep(${sheep.id})" class="action-btn">Sell</button>
        </div>
      </div>
    `;
    sheepContainer.appendChild(sheepElement);
  });
};

const updateShopUI = () => {
  const shopContainer = document.getElementById('shop-container');
  if (!shopContainer) return;
  
  shopContainer.innerHTML = '';
  
  shopItems.forEach(item => {
    const itemElement = document.createElement('div');
    itemElement.className = 'shop-item';
    itemElement.innerHTML = `
      <div class="item-info">
        <h3>${item.name}</h3>
        <p>${item.description}</p>
        <p>Price: $${item.price}</p>
        <p>Effect: +${item.effect_value} ${item.type}</p>
      </div>
      <button onclick="buyItem(${item.id})" class="buy-btn">Buy</button>
    `;
    shopContainer.appendChild(itemElement);
  });
};

const updateInventoryUI = () => {
  const inventoryContainer = document.getElementById('inventory-container');
  if (!inventoryContainer) return;
  
  inventoryContainer.innerHTML = '';
  
  userInventory.forEach(item => {
    const itemElement = document.createElement('div');
    itemElement.className = 'inventory-item';
    itemElement.innerHTML = `
      <div class="item-info">
        <h3>${item.name}</h3>
        <p>${item.description}</p>
        <p>Quantity: ${item.quantity}</p>
      </div>
      <button onclick="useItemOnSheep(${item.item_id})" class="use-btn">Use</button>
    `;
    inventoryContainer.appendChild(itemElement);
  });
};

// UI Functions
const showLoginForm = () => {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const gameContainer = document.getElementById('game-container');
  
  if (loginForm) loginForm.style.display = 'flex';
  if (registerForm) registerForm.style.display = 'none';
  if (gameContainer) gameContainer.style.display = 'none';
};

const showRegisterForm = () => {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const gameContainer = document.getElementById('game-container');
  
  if (loginForm) loginForm.style.display = 'none';
  if (registerForm) registerForm.style.display = 'flex';
  if (gameContainer) gameContainer.style.display = 'none';
};

const showGameContainer = () => {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const gameContainer = document.getElementById('game-container');
  
  if (loginForm) loginForm.style.display = 'none';
  if (registerForm) registerForm.style.display = 'none';
  if (gameContainer) gameContainer.style.display = 'block';
};

const showNotification = (message, type = 'info') => {
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.textContent = message;
  
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.remove();
  }, 3000);
};

const useItemOnSheep = (itemId) => {
  if (userSheep.length === 0) {
    showNotification('No sheep available to use item on', 'error');
    return;
  }
  
  // For simplicity, use on first sheep
  useItem(itemId, userSheep[0].id);
};

// Overlay Functions
function openGlassOverlay() {
  const overlay = document.getElementById('glass-overlay');
  overlay.classList.add('active');
  loadInventory();
}

function closeGlassOverlay() {
  const overlay = document.getElementById('glass-overlay');
  overlay.classList.remove('active');
}

function openShopOverlay() {
  const overlay = document.getElementById('shop-overlay');
  overlay.classList.add('active');
  loadShopItems();
}

function closeShopOverlay() {
  const overlay = document.getElementById('shop-overlay');
  overlay.classList.remove('active');
}

// Event Listeners
document.addEventListener('DOMContentLoaded', function() {
  // Check if user is logged in
  if (authToken) {
    showGameContainer();
    loadGameState();
    loadSheep();
    loadShopItems();
    loadInventory();
    
    // Initialize hay feeding system
    checkCooldown();
    updateCooldownDisplay();
    startCooldownTimer();
    initDragAndDrop();
  } else {
    showLoginForm();
  }
  
  // Login form submission
  const loginForm = document.getElementById('login-form-element');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('username').value;
      const password = document.getElementById('password').value;
      
      try {
        await login(username, password);
        showGameContainer();
        loadGameState();
        loadSheep();
        loadShopItems();
        loadInventory();
        
        // Initialize hay feeding system
        checkCooldown();
        updateCooldownDisplay();
        startCooldownTimer();
        initDragAndDrop();
      } catch (error) {
        showNotification(error.message, 'error');
      }
    });
  }
  
  // Register form submission
  const registerForm = document.getElementById('register-form-element');
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('reg-username').value;
      const password = document.getElementById('reg-password').value;
      
      try {
        await register(username, password);
        showGameContainer();
        loadGameState();
        loadSheep();
        loadShopItems();
        loadInventory();
        
        // Initialize hay feeding system
        checkCooldown();
        updateCooldownDisplay();
        startCooldownTimer();
        initDragAndDrop();
      } catch (error) {
        showNotification(error.message, 'error');
      }
    });
  }
  
  // Logout button
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', logout);
  }
  
  // Buy sheep button
  const buySheepBtn = document.getElementById('buy-sheep-btn');
  if (buySheepBtn) {
    buySheepBtn.addEventListener('click', buySheep);
  }
  
  // Anbar and shop buttons
  const anbarBtn = document.querySelector('.anbarbtn');
  const shopBtn = document.querySelector('.shopbtn');
  
  if (anbarBtn) anbarBtn.addEventListener('click', openGlassOverlay);
  if (shopBtn) shopBtn.addEventListener('click', openShopOverlay);
});

// Grass animation (existing code)
const grass = document.getElementById('grass');

for (let i = 0; i < 350; i++) {
    const blade = document.createElement('div');
    blade.style.position = 'absolute';
    blade.style.bottom = '0';
    blade.style.left = `${Math.random() * 100}%`;
    blade.style.width = '2px';
    blade.style.height = `${30 + Math.random() * 50}px`;
    blade.style.background = `hsl(${80 + Math.random() * 20}, 60%, 50%)`;
    blade.style.transformOrigin = 'bottom center';
    grass.appendChild(blade);

    (function (blade) {
        let sway = 0;
        function swayGrass() {
            sway += 0.02;
            blade.style.transform = `skewX(${Math.sin(sway) * 15}deg)`;
            requestAnimationFrame(swayGrass);
        }
        swayGrass();
    })(blade);
}

// Butterfly animation (existing code)
for (let i = 0; i < 5; i++) {
    const butterfly = document.createElement('div');
    butterfly.className = 'butterfly';
    butterfly.style.position = 'absolute';
    butterfly.style.left = `${Math.random() * 90 + 5}%`;
    butterfly.style.top = `${Math.random() * 80 + 10}%`;
    butterfly.style.animationDelay = `${Math.random() * 5}s`;
    butterfly.style.transform = `scale(${0.5 + Math.random()})`;
    document.querySelector('.scene-container').appendChild(butterfly);
}