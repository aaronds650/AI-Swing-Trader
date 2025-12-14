# Design Guidelines: AI Swing Trading Assistant

## Design Approach

**System:** Custom design system inspired by modern fintech applications (Robinhood, TradingView) with Material Design principles for data-heavy interfaces.

**Rationale:** This is a utility-focused, information-dense trading tool where clarity, hierarchy, and quick decision-making are paramount. Professional, clean aesthetics support rapid analysis without distraction.

---

## Typography

**Font Families:**
- **Primary:** Inter (via Google Fonts) - body text, data, labels
- **Monospace:** JetBrains Mono - numerical values, prices, percentages
- **Display:** Inter SemiBold/Bold - headings, alert titles

**Hierarchy:**
- **Alert Titles:** text-xl font-semibold
- **Section Headers:** text-lg font-semibold  
- **Trade Parameters (Entry/Stop/TP):** text-base font-mono font-medium
- **AI Commentary:** text-sm leading-relaxed
- **Labels/Metadata:** text-xs font-medium uppercase tracking-wide
- **Body Text:** text-base

---

## Layout System

**Spacing Primitives:** Tailwind units of 2, 4, 6, 8, 12, 16
- Component padding: p-4 to p-6
- Section margins: mb-8, mt-6
- Card spacing: space-y-4
- Grid gaps: gap-4 to gap-6

**Grid Structure:**
- Main dashboard: Two-column layout (sidebar + main content)
- Sidebar: w-64 fixed (watchlist, filters)
- Alert cards: Full-width stacked or 2-column grid on large screens
- Trade parameters: 3-column grid (Entry | Stop | Targets)

**Container:** max-w-7xl mx-auto px-4

---

## Component Library

### Alert Cards (Primary Component)
**Structure:**
- Rounded corners (rounded-lg)
- Subtle shadow (shadow-md)
- Padding: p-6
- Border-left accent (border-l-4) for alert priority/status
- Distinct visual sections: Header | Trade Params | AI Analysis

**Content Layout:**
```
┌─────────────────────────────────┐
│ [AI Badge] TICKER | Timeframe   │
│ Entry: $XX.XX  Stop: $XX.XX     │
│ TP1: $XX.XX  TP2: $XX.XX        │
├─────────────────────────────────┤
│ AI #1 Rationale (compact)       │
├─────────────────────────────────┤
│ AI #2 Review (brief/detailed)   │
└─────────────────────────────────┘
```

### AI Badges
- **AI #1 Badge:** Pill shape, font-mono text-xs, distinct from AI #2
- **AI #2 Badge:** Different visual treatment for peer reviewer
- Position: Top-left of alert card

### Trade Parameters Display
- **Grid layout:** Three equal columns
- **Labels:** Uppercase, text-xs, tracking-wide, muted
- **Values:** Large monospace (text-lg font-mono), prominent
- **R:R Ratio:** Display prominently with each TP level

### Watchlist Panel (Sidebar)
- Fixed left sidebar, h-screen, overflow-y-auto
- List items with ticker, brief status, time added
- Distinct visual state for "close to triggering"
- Click to expand full details

### Status Indicators
- **Scanning Status:** Animated pulse for active scans
- **Next Scan Timer:** Countdown display (text-sm font-mono)
- **Alert Priority:** Visual ranking (1-5 scale, star/badge system)

### Agreement/Disagreement Visual Treatment
- **Agreement:** Subtle checkmark icon, condensed text block
- **Disagreement:** Warning icon, expanded card section with structured bullets
- Use iconography (Heroicons) consistently

---

## Navigation

**Top Navigation Bar:**
- Fixed top, w-full, shadow-sm
- Logo/App name (left), scan status (center), user menu (right)
- Height: h-16

**Sidebar Navigation:**
- Active Alerts
- Watchlist (with count badge)
- History (Phase 2)
- Settings

---

## Data Visualization

**Technical Indicators Display:**
- Compact inline chips for indicators used (Ichimoku, EMA, etc.)
- Timeframe badge (Daily, 4H, 1H) with distinct styling
- Avoid heavy charting in MVP - text-based indicator summaries

**Numerical Emphasis:**
- All prices, percentages in monospace font
- Green/red semantic meaning (use sparingly, focus on structure)
- Consistent decimal precision ($XX.XX format)

---

## Responsive Behavior

**Mobile (< 768px):**
- Sidebar collapses to bottom sheet or hamburger menu
- Alert cards stack vertically
- Trade parameters grid: 2x2 or stacked
- Simplified AI commentary (collapsible)

**Tablet (768px - 1024px):**
- Sidebar remains visible
- Alert cards: Single column, full width

**Desktop (1024px+):**
- Full two-column layout
- Alert cards: Can display 2 across if space permits
- All information visible without scrolling individual cards

---

## Interaction Patterns

- **Alert Expansion:** Click card to reveal full AI commentary (if truncated)
- **Watchlist Items:** Hover shows quick preview, click for full detail
- **No Auto-Refresh Chaos:** Clear "New Alert" notifications, manual refresh or periodic silent updates
- **Minimal Animations:** Subtle fade-in for new alerts, no distracting motion

---

## Icons

**Library:** Heroicons (via CDN)
- AI/robot icons for AI badges
- Chart/trending icons for technical analysis
- Clock for scan timing
- Check/warning for AI agreement states
- Star/priority for alert ranking

---

## Accessibility

- High contrast for all text on backgrounds
- Focus states for all interactive elements (ring-2 ring-offset-2)
- ARIA labels for icon-only buttons
- Semantic HTML for alert cards (article, header, section)
- Keyboard navigation for all primary functions

---

## Key Design Principles

1. **Clarity Over Decoration:** Information hierarchy is paramount
2. **Scannable at a Glance:** Trade parameters instantly visible
3. **AI Distinction:** Clear visual separation between AI #1 and AI #2
4. **Professional Restraint:** No flashy colors or unnecessary animations
5. **Data Density:** Efficient use of space for maximum information display