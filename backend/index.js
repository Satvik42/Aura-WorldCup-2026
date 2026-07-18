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

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8080;

// Apply Helmet for basic HTTP header security protection
app.use(helmet({
  contentSecurityPolicy: false, // Turn off CSP for easy integration with API and Gmaps script
}));

// Apply CORS with standard open configuration for Hackathon PWA rewrites
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Set limit to 10MB to accommodate photo uploads in Base64 for vision translation
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Apply rate limiting: 100 requests per 5 minutes per IP address
const limiter = rateLimit({
  windowMs: 5 * 60 * 1000, 
  max: 150, 
  message: { error: "Too many requests from this IP. Please try again after 5 minutes." },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// Request tracking log
app.use((req, res, next) => {
  console.log(`[Aura Service Log] ${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Mount modular API router
app.use('/api', apiRouter);

// Serve static files from the frontend folder
const frontendPath = path.join(__dirname, '../frontend');
app.use(express.static(frontendPath));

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
  res.status(500).json({ error: "Internal server error occurred in routing execution" });
});

// Listen on configured port
app.listen(PORT, () => {
  console.log(`[Aura Server] Active on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode.`);
});
