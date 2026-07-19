import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import apiRouter from './routes/api.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

const app = express();
const PORT = process.env.PORT || 8080;

// Apply Helmet for basic HTTP header security protection
app.use(helmet({
  contentSecurityPolicy: false, // Turn off CSP for easy integration with API and Gmaps script
}));

// Setup Production CORS
const allowedOrigins = [
  'https://aura-worldcup-2026.web.app',
  'https://aura-worldcup-2026.firebaseapp.com'
];

if (process.env.ALLOWED_ORIGINS) {
  process.env.ALLOWED_ORIGINS.split(',').forEach(origin => {
    allowedOrigins.push(origin.trim());
  });
}

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, curl, or local test scripts)
    if (!origin) return callback(null, true);
    
    const isAllowed = allowedOrigins.includes(origin) ||
      origin.startsWith('http://localhost:') ||
      origin.startsWith('http://127.0.0.1:') ||
      origin === 'http://localhost' ||
      origin === 'http://127.0.0.1';
      
    if (isAllowed) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
};

app.use(cors(corsOptions));

// Set limit to 10MB to accommodate photo uploads in Base64 for vision translation
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Apply rate limiting: 150 requests per 5 minutes per IP address
const limiter = rateLimit({
  windowMs: 5 * 60 * 1000, 
  max: 150, 
  message: { error: "Too many requests from this IP. Please try again after 5 minutes." },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// Enhanced request tracking log
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[Aura Service Log] ${new Date().toISOString()} - ${req.method} ${req.originalUrl} - Status: ${res.statusCode} - Time: ${duration}ms`);
  });
  next();
});

// Serve static files from the frontend folder
const frontendPath = path.join(__dirname, '../frontend');

// Health check at root (GET /) for integration tests and simple pings
app.get('/', (req, res, next) => {
  if (
    process.env.NODE_ENV === 'test' ||
    req.headers['content-type'] === 'application/json' ||
    (req.headers.accept && req.headers.accept.includes('application/json'))
  ) {
    return res.status(200).json({
      app: "Aura (Ambient Universal Routing Assistant)",
      status: "operational",
      version: "1.0.0",
      engine: "Google Gemini Flash 3.5"
    });
  }
  next();
});

app.use(express.static(frontendPath));

// Mount modular API router
app.use('/api', apiRouter);

// Health check endpoint (Render compatibility)
app.get('/health', (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "Aura Backend",
    environment: process.env.NODE_ENV || "production"
  });
});

// Health check endpoint (explicitly named)
app.get('/api-health', (req, res) => {
  res.status(200).json({
    app: "Aura (Ambient Universal Routing Assistant)",
    status: "operational",
    version: "1.0.0",
    engine: "Google Gemini Flash 3.5"
  });
});

// Fallback for Page Not Found (SPA routing support)
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  res.sendFile(path.join(frontendPath, 'index.html'));
});

// Capture invalid API paths
app.use('/api', (req, res) => {
  res.status(404).json({ error: "Endpoint path not found" });
});

// Global internal exceptions handler
app.use((err, req, res, next) => {
  console.error('[Aura Global Exception Catch]:', err.stack || err.message);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal server error occurred in routing execution",
    error: process.env.NODE_ENV === 'production' ? {} : err.stack || err.toString()
  });
});

// Start Express server and setup graceful shutdown
const server = app.listen(PORT, () => {
  console.log(`[Aura Server] Active on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode.`);
});

// Graceful Shutdown
const handleGracefulShutdown = (signal) => {
  console.log(`[Aura Server] Received ${signal}. Initiating graceful shutdown...`);
  server.close(() => {
    console.log('[Aura Server] Server connections closed. Process terminating cleanly.');
    process.exit(0);
  });

  // Force shutdown after 10 seconds
  setTimeout(() => {
    console.error('[Aura Server] Forcefully shutting down after timeout.');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));
process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));
