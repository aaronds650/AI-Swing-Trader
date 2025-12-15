# SwingAI - Dual-AI Swing Trading Assistant

## Overview

SwingAI is a web application that functions as an AI-driven swing trading assistant. The system scans the stock market for high-confidence technical analysis-based swing trade setups using two separate AI models (OpenAI and Grok) that operate independently and then peer-review each other's findings. The application provides complete trade ideas including entry, stop loss, take-profit targets, and commentary from both AIs.

Key capabilities:
- AI-optimized 5-layer technical analysis framework (Regime Detection, Structure, Volatility, Entry Timing, Volume)
- Dual-AI collaboration workflow where one AI identifies setups and the other reviews
- Scheduled market scans during trading hours (10:30 AM, 1:00 PM, 3:30 PM ET)
- Watchlist management for forming setups
- Trade alert history tracking
- Performance analytics with AI accuracy metrics
- Trade outcome logging and win/loss tracking

## Technical Analysis Framework

The system uses a 5-layer AI-optimized technical analysis approach:

### Layer 1: Market Regime Detection (Mandatory Gatekeeper)
- ADX trend strength assessment
- ATR behavior and percentile ranking
- Classification: Trending, Ranging, Transitional, Volatility Compression, or Volatility Expansion
- If regime is unfavorable, no trade is proposed

### Layer 2: Structure & Trend (Primary Decision Layer)
- EMA alignment and slope (20/50/100/200)
- Price structure analysis (Higher Highs/Higher Lows or Lower Highs/Lower Lows)
- Key support/resistance levels

### Layer 3: Volatility & Expansion (Edge Creation)
- Bollinger Band width analysis
- Keltner Channel squeeze detection
- Range compression identification

### Layer 4: Entry Timing & Risk (Execution)
- Fibonacci retracement levels (38.2%, 50%, 61.8%)
- ATR-based stop loss placement
- Invalidation level calculation

### Layer 5: Volume & Institutional Context (Confirmation)
- Relative volume analysis
- VWAP positioning
- Volume/price divergence warnings

**Note:** Ichimoku Cloud is available as optional contextual confirmation only - never the primary driver.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight client-side routing)
- **State Management**: TanStack React Query for server state
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming (dark/light mode support)
- **Build Tool**: Vite with React plugin

The frontend follows a page-based structure with shared components. Pages include Dashboard, Watchlist, History, and Settings. Custom components handle trade alerts, AI badges, scan status indicators, and filter controls.

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **API Design**: RESTful JSON API with `/api/*` routes
- **Scheduling**: node-cron for scheduled market scans
- **Build**: esbuild bundles server code for production

The server handles API routes for alerts, watchlist items, scan status, and manual scan triggers. A scheduler manages automatic market scans during trading hours.

### Data Layer
- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Schema Location**: `shared/schema.ts` contains all table definitions
- **Storage**: Currently uses in-memory storage (MemStorage class) with database schema ready for PostgreSQL migration

Core data models:
- `tradeAlerts`: Complete trade setups with entry/exit points and dual-AI analysis
- `watchlistItems`: Forming setups being monitored
- `scanStatus`: Tracks scanning progress and scheduling

### AI Integration
- **Primary AI**: OpenAI (GPT) via custom base URL configuration
- **Secondary AI**: Grok via OpenRouter API
- **Workflow**: Either AI can identify setups (becomes AI #1), the other reviews (AI #2)
- **Analysis**: Technical analysis prompts with mock data generation for development

### Project Structure
```
client/           # Frontend React application
  src/
    components/   # Reusable UI components
    pages/        # Route page components
    hooks/        # Custom React hooks
    lib/          # Utilities and query client
server/           # Backend Express application
  routes.ts       # API route definitions
  ai-service.ts   # Dual-AI integration logic
  scheduler.ts    # Cron-based scan scheduling
  storage.ts      # Data persistence layer
shared/           # Shared code between client/server
  schema.ts       # Drizzle database schema
```

## External Dependencies

### AI Services
- **OpenAI API**: Primary AI for market analysis (configured via `AI_INTEGRATIONS_OPENAI_BASE_URL` and `AI_INTEGRATIONS_OPENAI_API_KEY`)
- **OpenRouter API**: Grok access for secondary AI analysis (configured via `AI_INTEGRATIONS_OPENROUTER_BASE_URL` and `AI_INTEGRATIONS_OPENROUTER_API_KEY`)

### Database
- **PostgreSQL**: Production database (configured via `DATABASE_URL` environment variable)
- **Drizzle Kit**: Database migrations stored in `./migrations` directory

### Key npm Dependencies
- `drizzle-orm` / `drizzle-zod`: Database ORM and schema validation
- `@tanstack/react-query`: Server state management
- `node-cron`: Scheduled task execution
- `openai`: OpenAI SDK (used for both OpenAI and OpenRouter)
- Radix UI primitives: Accessible UI component foundations
- `wouter`: Client-side routing
- `zod`: Runtime type validation