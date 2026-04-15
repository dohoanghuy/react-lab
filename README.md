# react-lab

A hands-on learning repo for going from backend developer to React expert.
Each lab is a focused, runnable project built around a **trading / finance** domain.

## Stack

| Layer | Tool |
|---|---|
| Build | Vite + TypeScript (strict) |
| Routing | TanStack Router v1 |
| Server State | TanStack Query v5 |
| Client State | Zustand |
| Data Viz | Recharts + Lightweight Charts |
| GraphQL Server | GraphQL Yoga (Node.js) |
| GraphQL Client | Apollo Client + graphql-codegen |
| Capstone Shell | Next.js 15 App Router |

---

## How to run a lab

```bash
# Phase 1 — React Core
pnpm --filter 01-react-core run dev    # http://localhost:5173

# Phase 2 — Routing & Server State
pnpm --filter 02-routing-query run dev # http://localhost:5174
```

## Curriculum

### ✅ Phase 1 — React Core (`labs/01-react-core`)
| Lab | Topic | Key Concepts |
|-----|-------|-------------|
| 1.1 | Components & Props | function components, typed props, composition, children |
| 1.2 | useState & Events | controlled inputs, immutable updates, derived state |
| 1.3 | useEffect & Fetch | Binance REST API, AbortController, async state machine |
| 1.4 | Lists & Conditional Rendering | keys, filter/sort, skeleton/empty/error states |
| 1.5 | useMemo / useCallback / useRef | memoization, React.memo, DOM refs, mutable refs |
| 1.6 | Custom Hooks | useWebSocket (Binance live stream), useInterval, useLocalStorage |
| 1.7 | Context API | createContext, Provider, DI pattern, memoized value |
| 1.8 | useReducer | order book state machine, discriminated union actions |

### ✅ Phase 2 — Routing & Server State (`labs/02-routing-query`)
| Lab | Topic | Key Concepts |
|-----|-------|-------------|
| 2.1 | TanStack Router | type-safe routes, route params, search params, loaders |
| 2.2 | TanStack Query — useQuery | staleTime, caching, background refetch, select |
| 2.3 | useMutation + Optimistic UI | optimistic updates, rollback, cache invalidation |
| 2.4 | Suspense + ErrorBoundary | React Suspense, error boundaries, streaming |
| 2.5 | Recharts — OHLCV Chart | ComposedChart, candlestick, volume bar, zoom |

### 🔜 Phase 3 — GraphQL BFF (`labs/03-graphql-server`)
SDL-first schema · GraphQL Yoga · DataLoader · Mutations · Subscriptions

### 🔜 Phase 4 — React + GraphQL (`labs/04-react-graphql`)
Apollo Client · useQuery / useMutation / useSubscription · graphql-codegen · Fragment colocation

### 🔜 Phase 5 — Advanced React 19 (`labs/05-react19`)
React Server Components · Server Actions · `use()` · `useOptimistic` · `useTransition`

### 🔜 Phase 6 — Capstone: Trading Dashboard (`capstone/`)
Next.js 15 App Router + GraphQL Yoga BFF + full feature set

---

## Repo structure

```
react-lab/
  labs/
    01-react-core/       Vite + React 19 — 8 focused labs
    02-routing-query/    Vite + TanStack Router + TanStack Query
    03-graphql-server/   Node.js — GraphQL Yoga BFF
    04-react-graphql/    Vite + Apollo Client
    05-react19/          Next.js 15 — RSC, Server Actions
  capstone/
    apps/dashboard/      Next.js 15 App Router
    packages/
      graphql-server/    GraphQL Yoga BFF
      graphql-schema/    Shared SDL + codegen output
```
