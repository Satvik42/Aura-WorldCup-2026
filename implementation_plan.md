# Aura — Implementation Plan
### Ambient Universal Routing Assistant
> GenAI-powered Context-Aware Stadium Assistant for FIFA World Cup 2026

---

# Vision

Aura is a mobile-first Progressive Web Application (PWA) that proactively assists international football fans before, during, and after a match.

Unlike traditional AI chatbots, Aura acts as a **Context-Aware Decision Engine**, understanding the user's current situation without requiring explicit input. It combines real-time stadium operations, location awareness, crowd intelligence, multilingual communication, accessibility, and Gemini-powered reasoning to reduce stress and improve the overall tournament experience.

---

# Objectives

- Reduce navigation friction inside and around stadiums.
- Improve fan safety using contextual AI.
- Provide multilingual and dialect-aware assistance.
- Improve accessibility for every visitor.
- Deliver personalized routing using real-time operational data.
- Demonstrate practical Generative AI instead of an FAQ chatbot.

---

# Core Product Philosophy

Aura should feel like an invisible assistant.

Instead of asking users for information repeatedly, the system should already understand:

- Current stadium
- Current match
- Current location
- Current crowd conditions
- Ticket information
- Match timeline
- Preferred language
- Device settings
- Accessibility preferences

Every AI interaction should feel proactive instead of reactive.

---

# User Journey

## Before Match

- Detect nearby stadium
- Retrieve ticket details
- Suggest departure time
- Recommend transport
- Predict crowd congestion
- Generate personalized reminders

---

## Arrival

- Detect current gate
- Identify congestion
- Recommend fastest entrance
- Translate signs automatically
- Provide voice navigation
- Guide accessible entrances if required

---

## During Match

- Locate nearest facilities
- Find shortest restroom queues
- Food recommendations
- Accessibility assistance
- Live stadium announcements
- Emergency guidance

---

## After Match

- Crowd-aware exit routing
- Public transport guidance
- Taxi pickup recommendations
- Walking route optimization
- Safety alerts

---

# System Architecture

```

User

↓

Firebase Hosting (PWA)

↓

Cloud Run REST API

↓

Firestore + Google Maps

↓

Gemini Flash 3.5

↓

JSON Response

↓

Frontend

```

Everything is completely serverless.

---

# Technology Stack

## Frontend

Hosted using

- Firebase Hosting

Technology

- HTML
- CSS
- Vanilla JavaScript

Features

- Progressive Web App
- Mobile-first
- Offline support
- Voice Input
- Camera Access
- GPS
- Push Notifications

---

## Backend

Hosted on

Cloud Run

Technology

- Node.js
- Express.js

Responsibilities

- REST APIs
- Authentication
- Prompt construction
- Firestore queries
- Context builder
- Function calling
- AI orchestration
- Logging
- Security

---

## Database

Firestore

Collections

```

users/

stadiums/

matches/

crowd_density/

gates/

restaurants/

transport/

weather/

alerts/

accessibility/

medical/

fan_zones/

```

---

## AI

Google Gemini Flash 3.5

Responsibilities

- Context reasoning
- Stress detection
- Dialect detection
- Tone adaptation
- Route optimization
- Vision understanding
- Translation
- Accessibility reasoning

---

## Static Knowledge

Gemini Embedding API

Used only for

- Stadium manuals
- Accessibility documentation
- FIFA regulations
- Emergency procedures

No Vector Database required.

---

# Functional Modules

## 1. Context Engine

Responsible for understanding

- GPS
- Match timing
- Ticket
- Current stadium
- User history
- Device language
- Accessibility settings
- Crowd density
- Weather

Output

```

Unified Context Object

```

---

## 2. AI Decision Engine

Consumes

```

Context

+

Relevant Firestore Data

```

Produces

- Personalized response
- Route
- Alerts
- Recommendations
- Tone
- Language

---

## 3. Navigation Engine

Features

- Gate routing
- Indoor navigation
- Queue avoidance
- Crowd prediction
- Sustainable walking routes
- Accessible routes

---

## 4. Vision Engine

User uploads

- Stadium sign
- Landmark
- Facility
- Exit board

Gemini

- Detects location
- Reads text
- Translates
- Provides navigation

---

## 5. Accessibility Engine

Supports

- Screen readers
- Voice interface
- High contrast
- Large text
- Audio navigation
- Haptic feedback
- Color-safe UI
- Simple language mode

---

# API Endpoints

```

POST /api/chat

POST /api/navigation

POST /api/context

POST /api/crowd

POST /api/vision

POST /api/location

POST /api/alerts

POST /api/user

GET /api/match

GET /api/stadium

```

---

# Security

## Development

```

.env

```

Contains

```

GEMINI_API_KEY

MAPS_API_KEY

FIREBASE_CONFIG

```

Ignored using

```

.gitignore

```

---

## Production

Google Secret Manager

Cloud Run reads secrets during runtime.

Frontend never receives AI credentials.

---

# Serverless Design

Firebase Hosting

↓

Cloud Run

↓

Firestore

↓

Gemini

Benefits

- Auto scaling
- Scale to zero
- Low latency
- Reduced operational cost

---

# Timeout Strategy

Normal AI Requests

20 seconds

Navigation

15 seconds

Vision

45 seconds

If timeout occurs

```

{
"status":"processing",
"retry":true
}

```

Long-running tasks should be processed asynchronously where applicable.

---

# UI / UX Design Principles

## Design Language

Aura follows a calm, minimal, and inclusive interface inspired by modern Google Material Design.

The interface should reduce cognitive load, especially in stressful situations.

Every screen must prioritize readability over visual decoration.

---

# Theme

Complete Light Theme

Primary Background

```

#FAFBFC

```

Surface

```

#FFFFFF

```

Primary Accent

```

#2563EB

```

Secondary Accent

```

#22C55E

```

Warning

```

#F59E0B

```

Danger

```

#DC2626

```

Borders

```

#E5E7EB

```

Primary Text

```

#111827

```

Secondary Text

```

#6B7280

```

---

# Accessibility Guidelines

The entire experience must comply with WCAG 2.2 AA.

## Typography

Minimum font size

16px

Body

18px preferred

Large buttons

Minimum height

48px

Touch targets

Minimum

48x48

Line spacing

1.5

---

## Color Contrast

Maintain minimum

4.5:1

Never communicate information using color alone.

Always pair

- icons
- labels
- patterns

---

## Inclusive Navigation

Every feature should support

- Voice navigation
- Keyboard navigation
- Screen readers
- Gesture navigation

---

## Accessibility Features

- Text-to-Speech
- Speech-to-Text
- Voice Commands
- Adjustable Font Size
- Dyslexia-friendly fonts
- Reduced Motion Mode
- Haptic Feedback
- High Contrast Toggle
- Simple Language Mode

---

# Screen Flow

Splash

↓

Location Detection

↓

Home Dashboard

↓

AI Assistant

↓

Navigation

↓

Live Match

↓

Accessibility

↓

Profile

---

# Home Dashboard

Cards

- Current Match
- Crowd Status
- Route Recommendation
- Nearby Facilities
- Alerts
- Weather

Floating AI Button

Bottom Navigation

- Home
- Navigate
- Camera
- AI
- Profile

---

# AI Chat Screen

Supports

- Voice
- Text
- Images

Suggested prompts

- Find restroom
- Exit safely
- Translate sign
- Food nearby
- Crowd status

---

# Navigation Screen

Displays

- Live route
- Gate status
- Walking time
- Crowd density
- Accessible route

---

# Camera Screen

Capture

↓

Gemini Vision

↓

Result

- Translation
- Navigation
- Landmark detection

---

# Notifications

Examples

"Gate C is crowded. We recommend Gate D."

"Train departures increase in 10 minutes."

"Heavy sunlight near Section 108."

"Medical assistance is available 120m ahead."

---

# Development Phases

## Phase 1

Foundation

- Firebase
- Hosting
- Cloud Run
- Firestore
- Authentication

---

## Phase 2

Backend APIs

- User
- Context
- Chat
- Navigation

---

## Phase 3

Gemini Integration

- Prompt Engine
- Context Engine
- Vision
- Translation

---

## Phase 4

Frontend

- Home
- Navigation
- Camera
- AI Chat
- Profile

---

## Phase 5

Accessibility

- Voice
- Screen Reader
- Reduced Motion
- Large Text
- Keyboard Support

---

## Phase 6

Testing

- Unit Tests
- Integration Tests
- API Tests
- Prompt Evaluation
- Accessibility Audit
- Load Testing

---

# Evaluation Alignment

## 🟢 High Impact (60%)

- Context-Aware AI Brain
- Dynamic Prompt Engineering
- Stress Detection
- Dialect Detection
- Real-Time Crowd Navigation
- Personalized Recommendations
- Vision-Based Assistance
- Function Calling for Live Stadium Intelligence

---

## 🟡 Medium Impact (30%)

### Code Quality

- Modular architecture
- Clean folder structure
- Reusable components
- Service-oriented backend

### Security

- Secret Manager
- Environment variables
- API validation
- Rate limiting
- Input sanitization

### Efficiency

- Firestore indexed queries
- Cached responses
- Minimal Gemini calls
- Serverless auto scaling

### Testing

- Unit
- Integration
- Prompt evaluation
- Accessibility testing

---

## 🔵 Low Impact (10%)

### Accessibility

- WCAG 2.2 AA
- Voice-first interaction
- Inclusive design
- High contrast
- Screen reader support

### UI Polish

- Modern Material Design
- Soft shadows
- Rounded components
- Smooth micro-interactions
- Complete light theme
- Consistent spacing
- Premium FIFA-inspired experience

---

# Expected Deliverables

- Mobile-first Progressive Web App
- Firebase Hosting deployment
- Cloud Run backend
- Firestore integration
- Gemini Flash 3.5 integration
- Context-aware AI routing engine
- Vision-powered multilingual assistant
- Accessible and inclusive UI
- Serverless architecture
- Production-ready REST APIs
- Comprehensive documentation
- Demo-ready MVP for FIFA World Cup 2026