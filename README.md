# 🌦️✈️ Weather + Travel AI Agent

A powerful AI-powered travel planning agent that combines real-time weather data, flight/hotel search, and OpenAI's intelligence to create personalized trip plans. Built with Node.js, Express, and modern web technologies.

## 🚀 Features

- **🌦️ Real-time Weather**: Current weather conditions and forecasts for any destination
- **✈️ Flight Search**: Live flight options using Amadeus API
- **🏨 Hotel Search**: Hotel recommendations with pricing and amenities
- **🤖 AI Trip Planning**: Personalized itineraries powered by OpenAI GPT-4
- **📱 Responsive UI**: Beautiful, mobile-first design
- **⚡ Fast & Cached**: Optimized performance with intelligent caching
- **🔒 Secure**: API keys protected, rate limiting, and error handling

## 🛠️ Tech Stack

- **Backend**: Node.js, Express.js
- **APIs**: OpenWeatherMap, Amadeus, OpenAI
- **Frontend**: HTML5, CSS3, JavaScript (Vanilla)
- **Caching**: Node-cache for API response caching
- **Deployment**: Render.com ready
- **Security**: Rate limiting, CORS, environment variables

## 📋 Prerequisites

Before you begin, ensure you have:

- Node.js (v16 or higher)
- npm or yarn
- API keys for:
  - [OpenWeatherMap](https://openweathermap.org/api) (Free)
  - [Amadeus](https://developers.amadeus.com/) (Free tier available)
  - [OpenAI](https://platform.openai.com/api-keys) (Paid)

## 🚀 Quick Start

### 1. Clone the Repository
```bash
git clone <your-repo-url>
cd weather-travel-ai-agent
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Environment Setup
```bash
# Copy the example environment file
cp env.example .env

# Edit .env with your API keys
nano .env
```

### 4. Configure API Keys

Edit your `.env` file with the following:

```env
# Server Configuration
PORT=3000

# OpenWeatherMap API Key (Free)
OWM_API_KEY=your_openweathermap_api_key_here

# Amadeus API Credentials (Free tier available)
AMADEUS_CLIENT_ID=your_amadeus_client_id_here
AMADEUS_CLIENT_SECRET=your_amadeus_client_secret_here

Hugging Face API Key (FREE)
# Get your API key from: https://huggingface.co/settings/tokens
```

### 5. Run the Application
```bash
# Development mode
npm run dev

# Production mode
npm start
```

### 6. Access the Application
Open your browser and navigate to:
- **Local**: `http://localhost:3000`
- **Health Check**: `http://localhost:3000/api/health`

## 🔑 API Keys Setup

### OpenWeatherMap (Free)
1. Visit [OpenWeatherMap API](https://openweathermap.org/api)
2. Sign up for a free account
3. Get your API key from the dashboard
4. Add to `.env` as `OWM_API_KEY`

### Amadeus (Free Tier)
1. Visit [Amadeus Developers](https://developers.amadeus.com/)
2. Create a free account
3. Create a new app to get Client ID and Secret
4. Add to `.env` as `AMADEUS_CLIENT_ID` and `AMADEUS_CLIENT_SECRET`

### OpenAI (Paid)
1. Visit [OpenAI Platform](https://platform.openai.com/api-keys)
2. Create an account and add payment method
3. Generate a new API key
4. Add to `.env` as `OPENAI_API_KEY`

## 📁 Project Structure

```
weather-travel-ai-agent/
├── public/
│   └── index.html          # Frontend UI
├── server.js               # Main Express server
├── package.json            # Dependencies and scripts
├── env.example             # Environment variables template
├── render.yaml             # Render deployment config
├── .gitignore              # Git ignore rules
└── README.md               # This file
```

## 🌐 API Endpoints

### Health Check
```http
GET /api/health
```
Returns service status and API key availability.

### Weather Data
```http
GET /api/weather?city=Delhi
```
Get current weather for a city.

### Flight Search
```http
GET /api/flights?origin=DEL&destination=LHR&departureDate=2024-01-15&adults=1
```
Search for flights between airports.

### Hotel Search
```http
GET /api/hotels?cityCode=LHR&checkInDate=2024-01-15&checkOutDate=2024-01-18&adults=1
```
Search for hotels in a city.

### AI Trip Planning
```http
POST /api/plan-trip
Content-Type: application/json

{
  "origin": "DEL",
  "destination": "LHR",
  "departureDate": "2024-01-15",
  "returnDate": "2024-01-18",
  "adults": 1,
  "preferences": ["culture", "food"]
}
```
Generate a complete AI-powered trip plan.

## 🚀 Deployment on Render

### 1. Push to GitHub
```bash
git add .
git commit -m "Initial commit"
git push origin main
```

### 2. Deploy on Render
1. Visit [Render.com](https://render.com)
2. Sign up/Login with GitHub
3. Click "New" → "Web Service"
4. Connect your GitHub repository
5. Configure the service:
   - **Name**: `weather-travel-ai-agent`
   - **Environment**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Instance Type**: `Free`

### 3. Environment Variables
Add these in Render dashboard:
- `OWM_API_KEY`: Your OpenWeatherMap API key
- `AMADEUS_CLIENT_ID`: Your Amadeus Client ID
- `AMADEUS_CLIENT_SECRET`: Your Amadeus Client Secret
- `OPENAI_API_KEY`: Your OpenAI API key
- `NODE_ENV`: `production`

### 4. Deploy
Click "Create Web Service" and wait for deployment to complete.

## 🤖 AgentVerse Integration

To integrate with AgentVerse or similar agent platforms:

1. **Deploy your backend** on Render (as above)
2. **Create an agent** in AgentVerse
3. **Configure webhook** to point to your Render URL
4. **Set up API endpoints** for agent communication

Example agent configuration:
```json
{
  "name": "Weather Travel Agent",
  "description": "AI-powered travel planning with weather data",
  "webhook_url": "https://your-app.onrender.com/api/plan-trip",
  "capabilities": ["weather", "flights", "hotels", "ai_planning"]
}
```

## 🔧 Configuration Options

### Caching
- Weather data: 5 minutes TTL
- Flight data: 5 minutes TTL
- Hotel data: 5 minutes TTL

### Rate Limiting
- 20 requests per 10 seconds per IP
- Configurable in `server.js`

### AI Model
- Default: `gpt-4o-mini`
- Configurable in `callOpenAI` function

## 🛡️ Security Features

- **API Key Protection**: All keys stored in environment variables
- **Rate Limiting**: Prevents API abuse
- **CORS**: Configured for web security
- **Input Validation**: Server-side validation for all inputs
- **Error Handling**: Graceful error responses

## 🧪 Testing

### Health Check
```bash
curl http://localhost:3000/api/health
```

### Weather API
```bash
curl "http://localhost:3000/api/weather?city=Delhi"
```

### Trip Planning
```bash
curl -X POST http://localhost:3000/api/plan-trip \
  -H "Content-Type: application/json" \
  -d '{
    "origin": "DEL",
    "destination": "LHR",
    "departureDate": "2024-01-15",
    "adults": 1,
    "preferences": ["culture"]
  }'
```

## 🐛 Troubleshooting

### Common Issues

1. **API Key Errors**
   - Verify all API keys are correct
   - Check API key permissions and quotas
   - Ensure environment variables are loaded

2. **Flight/Hotel Data Missing**
   - Amadeus free tier has limited data
   - Try different dates or destinations
   - Check Amadeus API status

3. **OpenAI Errors**
   - Verify API key and billing
   - Check rate limits
   - Ensure sufficient credits

4. **Deployment Issues**
   - Check Render logs
   - Verify environment variables
   - Ensure build commands are correct

## 📈 Performance Optimization

- **Caching**: API responses cached for 5 minutes
- **Rate Limiting**: Prevents API overuse
- **Error Handling**: Graceful degradation
- **Compression**: Express compression middleware
- **Static Files**: Optimized serving

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [OpenWeatherMap](https://openweathermap.org/) for weather data
- [Amadeus](https://developers.amadeus.com/) for travel data
- [OpenAI](https://openai.com/) for AI capabilities
- [Render](https://render.com/) for hosting platform

## 📞 Support

For support, email your-email@example.com or create an issue in the repository.

---

**Built with ❤️ for travelers and AI enthusiasts**