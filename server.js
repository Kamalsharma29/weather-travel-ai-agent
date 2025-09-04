require('dotenv').config();
const express = require('express');
const axios = require('axios');
const rateLimit = require('express-rate-limit');
const cors = require('cors');
const Amadeus = require('amadeus');
const NodeCache = require('node-cache');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Cache for API responses (5 minutes TTL)
const cache = new NodeCache({ stdTTL: 300 });

// Rate limiting
const limiter = rateLimit({ 
  windowMs: 10 * 1000, // 10 seconds
  max: 20, // limit each IP to 20 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

// Airport code to city name mapping
const airportToCity = {
  'DXB': 'Dubai',
  'DEL': 'Delhi',
  'BOM': 'Mumbai',
  'BLR': 'Bangalore',
  'LHR': 'London',
  'JFK': 'New York',
  'LAX': 'Los Angeles',
  'SIN': 'Singapore',
  'BKK': 'Bangkok',
  'NRT': 'Tokyo',
  'CDG': 'Paris',
  'FRA': 'Frankfurt',
  'MAD': 'Madrid',
  'FCO': 'Rome',
  'AMS': 'Amsterdam'
};

// Currency conversion rates (approximate, for demo purposes)
const currencyRates = {
  'USD': 1.0,
  'INR': 83.0,
  'EUR': 0.92,
  'GBP': 0.79,
  'AED': 3.67,
  'SGD': 1.35,
  'JPY': 149.0,
  'CAD': 1.36,
  'AUD': 1.52
};

// Currency symbols
const currencySymbols = {
  'USD': '$',
  'INR': '₹',
  'EUR': '€',
  'GBP': '£',
  'AED': 'د.إ',
  'SGD': 'S$',
  'JPY': '¥',
  'CAD': 'C$',
  'AUD': 'A$'
};

// Convert price from USD to target currency
function convertCurrency(priceUSD, targetCurrency) {
  const rate = currencyRates[targetCurrency] || 1.0;
  const convertedPrice = Math.round(priceUSD * rate);
  return {
    amount: convertedPrice,
    symbol: currencySymbols[targetCurrency] || '$',
    currency: targetCurrency
  };
}

// --- Weather Service: OpenWeatherMap ---
async function getWeather(city) {
  // Convert airport code to city name if needed
  const cityName = airportToCity[city.toUpperCase()] || city;
  const cacheKey = `weather_${cityName}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    console.log(`Weather cache hit for ${cityName}`);
    return cached;
  }

  try {
    const url = `https://api.openweathermap.org/data/2.5/weather`;
    const res = await axios.get(url, {
      params: { 
        q: cityName, 
        units: 'metric', 
        appid: process.env.OWM_API_KEY 
      }
    });
    
    const weatherData = {
      city: res.data.name,
      country: res.data.sys.country,
      temperature: res.data.main.temp,
      feels_like: res.data.main.feels_like,
      humidity: res.data.main.humidity,
      description: res.data.weather[0].description,
      icon: res.data.weather[0].icon,
      wind_speed: res.data.wind.speed,
      timestamp: new Date().toISOString()
    };

    cache.set(cacheKey, weatherData);
    return weatherData;
  } catch (error) {
    console.error('Weather API Error:', error.response?.data || error.message);
    // Return mock weather data as fallback
    return getMockWeather(cityName);
  }
}

// Mock weather data fallback
function getMockWeather(cityName) {
  const mockWeather = {
    city: cityName,
    country: 'Unknown',
    temperature: 25,
    feels_like: 27,
    humidity: 60,
    description: 'partly cloudy',
    icon: '02d',
    wind_speed: 5.5,
    timestamp: new Date().toISOString()
  };
  
  cache.set(`weather_${cityName}_fallback`, mockWeather);
  return mockWeather;
}

// --- Amadeus SDK Setup ---
const amadeus = new Amadeus({
  clientId: process.env.AMADEUS_CLIENT_ID,
  clientSecret: process.env.AMADEUS_CLIENT_SECRET
});

// Flight search with Amadeus
async function searchFlights(origin, destination, departureDate, adults = 1, budget = '2000', currency = 'USD') {
  const cacheKey = `flights_${origin}_${destination}_${departureDate}_${adults}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    console.log(`Flight cache hit for ${origin} to ${destination}`);
    return cached;
  }

  try {
    const response = await amadeus.shopping.flightOffersSearch.get({
      originLocationCode: origin,
      destinationLocationCode: destination,
      departureDate,
      adults: String(adults),
      max: 5 // Limit to top 5 results
    });

    const flights = response.data?.map(offer => ({
      id: offer.id,
      price: offer.price?.total,
      currency: offer.price?.currency,
      departure: {
        airport: offer.itineraries[0]?.segments[0]?.departure?.iataCode,
        time: offer.itineraries[0]?.segments[0]?.departure?.at
      },
      arrival: {
        airport: offer.itineraries[0]?.segments[offer.itineraries[0].segments.length - 1]?.arrival?.iataCode,
        time: offer.itineraries[0]?.segments[offer.itineraries[0].segments.length - 1]?.arrival?.at
      },
      duration: offer.itineraries[0]?.duration,
      segments: offer.itineraries[0]?.segments?.length || 1
    })) || [];

    cache.set(cacheKey, flights);
    return flights;
  } catch (error) {
    console.error('Amadeus Flight API Error:', error.response?.data || error.message);
    // Return mock flight data as fallback
    return getMockFlights(origin, destination, budget, currency);
  }
}

// Hotel search with Amadeus (with fallback)
async function searchHotels(cityCode, checkInDate, checkOutDate, adults = 1, budget = '2000', currency = 'USD') {
  const cacheKey = `hotels_${cityCode}_${checkInDate}_${checkOutDate}_${adults}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    console.log(`Hotel cache hit for ${cityCode}`);
    return cached;
  }

  try {
    // Check if amadeus is properly initialized
    if (!amadeus || !amadeus.shopping || !amadeus.shopping.hotelOffers) {
      throw new Error('Amadeus not properly initialized');
    }

    const response = await amadeus.shopping.hotelOffers.get({
      cityCode,
      checkInDate,
      checkOutDate,
      adults: String(adults),
      max: 5
    });

    const hotels = response.data?.map(offer => ({
      id: offer.id,
      name: offer.hotel?.name,
      rating: offer.hotel?.rating,
      price: offer.offers[0]?.price?.total,
      currency: offer.offers[0]?.price?.currency,
      address: offer.hotel?.address?.lines?.[0],
      amenities: offer.hotel?.amenities || []
    })) || [];

    cache.set(cacheKey, hotels);
    return hotels;
  } catch (error) {
    console.error('Amadeus Hotel API Error:', error.response?.data || error.message);
    // Return mock hotel data as fallback
    return getMockHotels(cityCode, budget, currency);
  }
}

// Mock flight data fallback with budget awareness
function getMockFlights(origin, destination, budget = '2000', currency = 'USD') {
  const budgetNum = budget === 'unlimited' ? 10000 : parseInt(budget);
  
  let mockFlights = [];
  
  if (budgetNum <= 500) {
    // Budget flights
    const priceUSD = 280;
    const converted = convertCurrency(priceUSD, currency);
    mockFlights = [
      {
        id: 'budget-flight-1',
        price: converted.amount.toString(),
        currency: converted.currency,
        symbol: converted.symbol,
        departure: {
          airport: origin,
          time: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
        },
        arrival: {
          airport: destination,
          time: new Date(Date.now() + 24 * 60 * 60 * 1000 + 12 * 60 * 60 * 1000).toISOString()
        },
        duration: 'PT12H30M',
        segments: 2,
        type: 'Budget'
      }
    ];
  } else if (budgetNum <= 1000) {
    // Economy flights
    const price1USD = 450;
    const price2USD = 380;
    const converted1 = convertCurrency(price1USD, currency);
    const converted2 = convertCurrency(price2USD, currency);
    
    mockFlights = [
      {
        id: 'economy-flight-1',
        price: converted1.amount.toString(),
        currency: converted1.currency,
        symbol: converted1.symbol,
        departure: {
          airport: origin,
          time: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
        },
        arrival: {
          airport: destination,
          time: new Date(Date.now() + 24 * 60 * 60 * 1000 + 8 * 60 * 60 * 1000).toISOString()
        },
        duration: 'PT8H30M',
        segments: 1,
        type: 'Economy'
      },
      {
        id: 'economy-flight-2',
        price: converted2.amount.toString(),
        currency: converted2.currency,
        symbol: converted2.symbol,
        departure: {
          airport: origin,
          time: new Date(Date.now() + 25 * 60 * 60 * 1000).toISOString()
        },
        arrival: {
          airport: destination,
          time: new Date(Date.now() + 25 * 60 * 60 * 1000 + 9 * 60 * 60 * 1000).toISOString()
        },
        duration: 'PT9H15M',
        segments: 2,
        type: 'Economy'
      }
    ];
  } else if (budgetNum <= 5000) {
    // Business flights
    const price1USD = 1200;
    const price2USD = 950;
    const converted1 = convertCurrency(price1USD, currency);
    const converted2 = convertCurrency(price2USD, currency);
    
    mockFlights = [
      {
        id: 'business-flight-1',
        price: converted1.amount.toString(),
        currency: converted1.currency,
        symbol: converted1.symbol,
        departure: {
          airport: origin,
          time: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
        },
        arrival: {
          airport: destination,
          time: new Date(Date.now() + 24 * 60 * 60 * 1000 + 7 * 60 * 60 * 1000).toISOString()
        },
        duration: 'PT7H15M',
        segments: 1,
        type: 'Business'
      },
      {
        id: 'business-flight-2',
        price: converted2.amount.toString(),
        currency: converted2.currency,
        symbol: converted2.symbol,
        departure: {
          airport: origin,
          time: new Date(Date.now() + 25 * 60 * 60 * 1000).toISOString()
        },
        arrival: {
          airport: destination,
          time: new Date(Date.now() + 25 * 60 * 60 * 1000 + 8 * 60 * 60 * 1000).toISOString()
        },
        duration: 'PT8H00M',
        segments: 1,
        type: 'Business'
      }
    ];
  } else {
    // First class flights
    const price1USD = 3500;
    const price2USD = 2800;
    const converted1 = convertCurrency(price1USD, currency);
    const converted2 = convertCurrency(price2USD, currency);
    
    mockFlights = [
      {
        id: 'first-flight-1',
        price: converted1.amount.toString(),
        currency: converted1.currency,
        symbol: converted1.symbol,
        departure: {
          airport: origin,
          time: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
        },
        arrival: {
          airport: destination,
          time: new Date(Date.now() + 24 * 60 * 60 * 1000 + 6 * 60 * 60 * 1000).toISOString()
        },
        duration: 'PT6H45M',
        segments: 1,
        type: 'First Class'
      },
      {
        id: 'first-flight-2',
        price: converted2.amount.toString(),
        currency: converted2.currency,
        symbol: converted2.symbol,
        departure: {
          airport: origin,
          time: new Date(Date.now() + 25 * 60 * 60 * 1000).toISOString()
        },
        arrival: {
          airport: destination,
          time: new Date(Date.now() + 25 * 60 * 60 * 1000 + 7 * 60 * 60 * 1000).toISOString()
        },
        duration: 'PT7H30M',
        segments: 1,
        type: 'First Class'
      }
    ];
  }
  
  cache.set(`flights_${origin}_${destination}_${budget}_fallback`, mockFlights);
  return mockFlights;
}

// Mock hotel data fallback with budget awareness
function getMockHotels(cityCode, budget = '2000', currency = 'USD') {
  const budgetNum = budget === 'unlimited' ? 10000 : parseInt(budget);
  
  let mockHotels = [];
  
  if (budgetNum <= 500) {
    // Budget hotels
    const price1USD = 45;
    const price2USD = 35;
    const converted1 = convertCurrency(price1USD, currency);
    const converted2 = convertCurrency(price2USD, currency);
    
    mockHotels = [
      {
        id: 'budget-hotel-1',
        name: 'Budget Inn ' + cityCode,
        rating: 2,
        price: converted1.amount.toString(),
        currency: converted1.currency,
        symbol: converted1.symbol,
        address: 'Downtown, ' + cityCode,
        amenities: ['WiFi', 'Parking'],
        type: 'Budget'
      },
      {
        id: 'budget-hotel-2',
        name: 'Hostel Central ' + cityCode,
        rating: 3,
        price: converted2.amount.toString(),
        currency: converted2.currency,
        symbol: converted2.symbol,
        address: 'City Center, ' + cityCode,
        amenities: ['WiFi', 'Shared Kitchen'],
        type: 'Hostel'
      }
    ];
  } else if (budgetNum <= 1000) {
    // Economy hotels
    const price1USD = 85;
    const price2USD = 95;
    const converted1 = convertCurrency(price1USD, currency);
    const converted2 = convertCurrency(price2USD, currency);
    
    mockHotels = [
      {
        id: 'economy-hotel-1',
        name: 'Comfort Inn ' + cityCode,
        rating: 3,
        price: converted1.amount.toString(),
        currency: converted1.currency,
        symbol: converted1.symbol,
        address: 'Business District, ' + cityCode,
        amenities: ['WiFi', 'Breakfast', 'Parking'],
        type: 'Economy'
      },
      {
        id: 'economy-hotel-2',
        name: 'Holiday Express ' + cityCode,
        rating: 3,
        price: converted2.amount.toString(),
        currency: converted2.currency,
        symbol: converted2.symbol,
        address: 'Airport Area, ' + cityCode,
        amenities: ['WiFi', 'Shuttle', 'Gym'],
        type: 'Economy'
      }
    ];
  } else if (budgetNum <= 5000) {
    // Business hotels
    const price1USD = 180;
    const price2USD = 220;
    const converted1 = convertCurrency(price1USD, currency);
    const converted2 = convertCurrency(price2USD, currency);
    
    mockHotels = [
      {
        id: 'business-hotel-1',
        name: 'Grand Hotel ' + cityCode,
        rating: 4,
        price: converted1.amount.toString(),
        currency: converted1.currency,
        symbol: converted1.symbol,
        address: 'City Center, ' + cityCode,
        amenities: ['WiFi', 'Pool', 'Gym', 'Spa', 'Restaurant'],
        type: 'Business'
      },
      {
        id: 'business-hotel-2',
        name: 'Marriott ' + cityCode,
        rating: 4,
        price: converted2.amount.toString(),
        currency: converted2.currency,
        symbol: converted2.symbol,
        address: 'Financial District, ' + cityCode,
        amenities: ['WiFi', 'Pool', 'Gym', 'Business Center', 'Concierge'],
        type: 'Business'
      }
    ];
  } else {
    // Luxury hotels
    const price1USD = 450;
    const price2USD = 520;
    const converted1 = convertCurrency(price1USD, currency);
    const converted2 = convertCurrency(price2USD, currency);
    
    mockHotels = [
      {
        id: 'luxury-hotel-1',
        name: 'Ritz Carlton ' + cityCode,
        rating: 5,
        price: converted1.amount.toString(),
        currency: converted1.currency,
        symbol: converted1.symbol,
        address: 'Waterfront, ' + cityCode,
        amenities: ['WiFi', 'Pool', 'Spa', 'Fine Dining', 'Concierge', 'Butler Service'],
        type: 'Luxury'
      },
      {
        id: 'luxury-hotel-2',
        name: 'Four Seasons ' + cityCode,
        rating: 5,
        price: converted2.amount.toString(),
        currency: converted2.currency,
        symbol: converted2.symbol,
        address: 'Historic District, ' + cityCode,
        amenities: ['WiFi', 'Pool', 'Spa', 'Michelin Restaurant', 'Concierge', 'Private Tours'],
        type: 'Luxury'
      }
    ];
  }
  
  cache.set(`hotels_${cityCode}_${budget}_fallback`, mockHotels);
  return mockHotels;
}

// --- Hugging Face AI Integration (FREE) ---
async function callHuggingFace(userMessage) {
  try {
    const response = await axios.post('https://api-inference.huggingface.co/models/microsoft/DialoGPT-medium', {
      inputs: userMessage,
      parameters: {
        max_length: 1000,
        temperature: 0.7,
        do_sample: true
      }
    }, {
      headers: { 
        'Authorization': `Bearer ${process.env.HUGGINGFACE_API_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    // Extract generated text from response
    const generatedText = response.data[0]?.generated_text || response.data;
    return generatedText;
  } catch (error) {
    console.error('Hugging Face API Error:', error.response?.data || error.message);
    // Fallback to simple response if API fails
    return generateFallbackResponse(userMessage);
  }
}

// Fallback response generator
function generateFallbackResponse(userMessage) {
  const responses = [
    "Based on your travel preferences, I recommend checking out local attractions and trying authentic cuisine. Don't forget to pack according to the weather conditions!",
    "For your trip, consider visiting popular landmarks and experiencing local culture. Make sure to book accommodations in advance and check weather forecasts.",
    "Your travel plan should include exploring the destination's highlights, trying local food, and taking weather-appropriate clothing. Enjoy your journey!",
    "I suggest creating a flexible itinerary that includes must-see attractions, local experiences, and time for relaxation. Check weather updates regularly."
  ];
  
  return responses[Math.floor(Math.random() * responses.length)];
}

// --- API Endpoints ---

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    services: {
      weather: !!process.env.OWM_API_KEY,
      travel: !!(process.env.AMADEUS_CLIENT_ID && process.env.AMADEUS_CLIENT_SECRET),
      ai: !!process.env.HUGGINGFACE_API_KEY
    }
  });
});

// Weather endpoint
app.get('/api/weather', async (req, res) => {
  try {
    const city = req.query.city || 'Delhi';
    const weather = await getWeather(city);
    res.json({ success: true, data: weather });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Flight search endpoint
app.get('/api/flights', async (req, res) => {
  try {
    const { origin, destination, departureDate, adults } = req.query;
    
    if (!origin || !destination || !departureDate) {
      return res.status(400).json({
        success: false,
        error: 'Missing required parameters: origin, destination, departureDate'
      });
    }

    const flights = await searchFlights(origin, destination, departureDate, adults);
    res.json({ success: true, data: flights });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Hotel search endpoint
app.get('/api/hotels', async (req, res) => {
  try {
    const { cityCode, checkInDate, checkOutDate, adults } = req.query;
    
    if (!cityCode || !checkInDate || !checkOutDate) {
      return res.status(400).json({
        success: false,
        error: 'Missing required parameters: cityCode, checkInDate, checkOutDate'
      });
    }

    const hotels = await searchHotels(cityCode, checkInDate, checkOutDate, adults);
    res.json({ success: true, data: hotels });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Main trip planning endpoint
app.post('/api/plan-trip', async (req, res) => {
  try {
    const { 
      origin, 
      destination, 
      departureDate, 
      returnDate,
      adults = 1,
      currency = 'USD',
      budget = '2000',
      preferences = {} 
    } = req.body;

    if (!origin || !destination || !departureDate) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: origin, destination, departureDate'
      });
    }

    console.log(`Planning trip: ${origin} → ${destination} on ${departureDate}`);

    // 1. Get weather data
    const weather = await getWeather(destination);
    
    // 2. Get flight options (budget-aware)
    const flights = await searchFlights(origin, destination, departureDate, adults, budget, currency);
    
    // 3. Get hotel options (budget-aware)
    const hotels = await searchHotels(destination, departureDate, returnDate || departureDate, adults, budget, currency);

    // 4. Generate AI trip plan
    const systemPrompt = `You are an expert travel planner and AI assistant. Create personalized, practical travel itineraries based on real-time data. Be friendly, informative, and include specific recommendations.`;

    const userMessage = `
Plan a trip with the following details:

DESTINATION: ${destination}
DEPARTURE DATE: ${departureDate}
${returnDate ? `RETURN DATE: ${returnDate}` : 'TRIP TYPE: One-way'}
TRAVELERS: ${adults} adult(s)
BUDGET: ${currencySymbols[currency] || '$'}${budget === 'unlimited' ? '10,000+' : budget} ${currency}

CURRENT WEATHER:
- Temperature: ${weather.temperature}°C (feels like ${weather.feels_like}°C)
- Conditions: ${weather.description}
- Humidity: ${weather.humidity}%
- Wind: ${weather.wind_speed} m/s

AVAILABLE FLIGHTS (Budget-Aware):
${flights.slice(0, 3).map((flight, i) => `
${i + 1}. ${flight.departure.airport} → ${flight.arrival.airport}
   Price: ${flight.price} ${flight.currency} (${flight.type || 'Standard'})
   Departure: ${new Date(flight.departure.time).toLocaleString()}
   Duration: ${flight.duration}
`).join('')}

AVAILABLE HOTELS (Budget-Aware):
${hotels.slice(0, 3).map((hotel, i) => `
${i + 1}. ${hotel.name} (${hotel.rating}⭐) - ${hotel.type || 'Standard'}
   Price: ${hotel.price} ${hotel.currency}/night
   Address: ${hotel.address}
   Amenities: ${hotel.amenities.join(', ')}
`).join('')}

TRAVELER PREFERENCES:
${JSON.stringify(preferences, null, 2)}

Please provide:
1. A 3-day detailed itinerary with activities, timings, and locations
2. Packing recommendations based on weather
3. Transportation tips within the city
4. Restaurant recommendations (2-3 options) within budget
5. Important travel tips and warnings
6. Detailed budget breakdown estimate (flights + hotels + activities + food + transport)
7. Money-saving tips for the destination
8. Alternative activities if budget is tight

Format your response in a clear, structured way that's easy to read.
`;

    const aiPlan = await callHuggingFace(userMessage);

    res.json({
      success: true,
      data: {
        plan: aiPlan,
        weather,
        flights: flights.slice(0, 3),
        hotels: hotels.slice(0, 3),
        metadata: {
          generated_at: new Date().toISOString(),
          destination,
          departure_date: departureDate
        }
      }
    });

  } catch (error) {
    console.error('Trip planning error:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Serve the main page
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/public/index.html');
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  res.status(500).json({
    success: false,
    error: 'Internal server error'
  });
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Weather + Travel AI Agent running on port ${PORT}`);
  console.log(`🌐 Open http://localhost:${PORT} to use the agent`);
  console.log(`📊 Health check: http://localhost:${PORT}/api/health`);
});
