# Sheep Farming Game API

A complete sheep farming game with a full-stack API implementation featuring user authentication, game state management, sheep care, shop system, and real-time game mechanics.

## Features

### 🎮 Game Features
- **User Authentication**: Secure login/register system with JWT tokens
- **Sheep Management**: Buy, sell, and care for sheep with individual stats
- **Resource Management**: Money, hay, and health tracking
- **Shop System**: Purchase items to improve sheep health and happiness
- **Inventory System**: Manage purchased items and use them on sheep
- **Real-time Updates**: Sheep stats change over time automatically
- **Beautiful UI**: Glass morphism design with animations

### 🔧 Technical Features
- **RESTful API**: Complete backend with Express.js
- **Database**: SQLite with proper relationships
- **Security**: JWT authentication, password hashing, rate limiting
- **Real-time**: Automatic sheep stat updates every minute
- **Responsive Design**: Works on desktop and mobile devices

## API Endpoints

### Authentication
- `POST /api/register` - Create new user account
- `POST /api/login` - User login

### Game State
- `GET /api/game-state` - Get current game state (money, hay, health)
- `GET /api/sheep` - Get user's sheep list
- `GET /api/shop` - Get available shop items
- `GET /api/inventory` - Get user's inventory

### Game Actions
- `POST /api/feed-sheep` - Feed a sheep (consumes hay)
- `POST /api/buy-item` - Purchase item from shop
- `POST /api/use-item` - Use item on sheep
- `POST /api/sell-sheep` - Sell sheep for money
- `POST /api/buy-sheep` - Purchase new sheep

## Database Schema

### Users Table
- `id` (Primary Key)
- `username` (Unique)
- `password` (Hashed)
- `created_at`

### Game State Table
- `user_id` (Foreign Key)
- `money` (Default: 1000)
- `hay` (Default: 50)
- `health` (Default: 100)
- `sheep_count` (Default: 1)

### Sheep Table
- `id` (Primary Key)
- `user_id` (Foreign Key)
- `name` (Default: "Sheep")
- `health` (0-100)
- `hunger` (0-100)
- `happiness` (0-100)
- `age` (Days)

### Shop Items Table
- `id` (Primary Key)
- `name`
- `type` (food/health/happiness)
- `price`
- `effect_value`
- `description`

### User Inventory Table
- `user_id` (Foreign Key)
- `item_id` (Foreign Key)
- `quantity`

## Installation & Setup

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn

### Installation Steps

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Start the Server**
   ```bash
   npm start
   ```
   Or for development with auto-restart:
   ```bash
   npm run dev
   ```

3. **Access the Application**
   - Open your browser and go to `http://localhost:3000`
   - Register a new account or login with existing credentials

## Game Mechanics

### Sheep Stats
- **Health**: Decreases when sheep is hungry (hunger > 80)
- **Hunger**: Increases over time, affects health and happiness
- **Happiness**: Decreases when sheep is hungry (hunger > 60)
- **Age**: Increases daily, affects selling price

### Resource Management
- **Money**: Earn by selling sheep, spend on items and new sheep
- **Hay**: Used to feed sheep, purchased from shop
- **Items**: Various items to improve sheep stats

### Shop Items
- **Hay**: Basic food (+20 hunger reduction, +5 health)
- **Premium Hay**: High-quality food (+50 hunger reduction, +5 health)
- **Medicine**: Health restoration (+30 health)
- **Vitamin**: Strong health boost (+80 health)
- **Toy**: Happiness boost (+20 happiness)
- **Luxury Toy**: Premium happiness boost (+50 happiness)

### Sheep Pricing
Sheep sell price is calculated based on:
- Base price: $100
- Health bonus: $2 per health point
- Happiness bonus: $1.5 per happiness point

## API Usage Examples

### Register New User
```javascript
const response = await fetch('http://localhost:3000/api/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    username: 'farmer123',
    password: 'securepassword'
  })
});
```

### Login User
```javascript
const response = await fetch('http://localhost:3000/api/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    username: 'farmer123',
    password: 'securepassword'
  })
});
const { token } = await response.json();
```

### Get Game State (Authenticated)
```javascript
const response = await fetch('http://localhost:3000/api/game-state', {
  headers: {
    'Authorization': `Bearer ${token}`
  }
});
```

### Feed Sheep
```javascript
const response = await fetch('http://localhost:3000/api/feed-sheep', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  },
  body: JSON.stringify({ sheepId: 1 })
});
```

## Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcrypt for secure password storage
- **Rate Limiting**: Prevents API abuse
- **CORS Protection**: Configured for web application
- **Helmet Security**: Additional security headers

## Game Loop

The server runs an automatic game loop that:
1. Updates sheep hunger every minute
2. Decreases health for hungry sheep
3. Decreases happiness for hungry sheep
4. Increases sheep age

## File Structure

```
├── server.js              # Main Express server
├── package.json           # Dependencies and scripts
├── index.html            # Frontend application
├── script.js             # Frontend JavaScript
├── style.css             # Frontend styles
├── image/                # Game assets
└── README.md            # Documentation
```

## Environment Variables

Create a `.env` file in the root directory:
```
PORT=3000
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
NODE_ENV=development
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - feel free to use this project for learning or commercial purposes.

## Support

If you encounter any issues or have questions, please open an issue on the repository. 