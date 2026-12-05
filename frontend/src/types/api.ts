// Strict TypeScript interfaces matching docs/05-data-model.md & docs/06-api-contract.md

export type PredictionVerdict = "LIKELY_UP" | "LIKELY_DOWN" | "NEUTRAL";
export type TradeDirection = "LONG" | "SHORT";
export type TradeStatus = "OPEN" | "CLOSED" | "TARGET_HIT" | "STOPPED_OUT";
export type PostStance = "BULLISH" | "BEARISH";
export type CurrencyPreference = "INR" | "USD";

// Standard API Envelopes (06-api-contract.md)
export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  message?: string;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
  fields?: Record<string, string | string[]>;
}

export interface ApiErrorResponse {
  success: false;
  error: ApiErrorDetail;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

// User & Virtual Wallet (05-data-model.md + GET /api/v1/auth/me)
export interface User {
  userId: string;
  username: string;
  email: string;
  virtualBalance: number;
  currencyPreference: CurrencyPreference;
  createdAt: string;
  updatedAt: string;
}

export interface WalletSummary {
  availableCash: number;
  investedAmount: number;
  netPnl: number;
  netPnlPercent: number;
  currency: CurrencyPreference;
}

export interface AuthMeResponse {
  user: User;
  wallet: WalletSummary;
}

export interface AuthTokenResponse {
  accessToken: string;
  tokenType: string;
  user: User;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  currencyPreference?: CurrencyPreference;
}

export interface LoginRequest {
  email: string;
  password: string;
}

// Market Data & Cache (05-data-model.md)
export interface OhlcvCandle {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface StockSearchItem {
  ticker: string;
  companyName: string;
  exchange: string;
  currency: CurrencyPreference | string;
}

export interface StockCache {
  ticker: string;
  exchange: string;
  companyName: string;
  currency: CurrencyPreference | string;
  ohlcvJson: OhlcvCandle[];
  fundamentalsJson: Record<string, number | string | null>;
  lastFetchedAt: string;
}

// Prediction Snapshot (05-data-model.md)
export interface ForecastConePoint {
  date: string;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  lower_95?: number;
  median?: number;
  upper_95?: number;
  arimaForecast?: number | null;
}

export interface MathDriver {
  name: string;
  value: number | string;
  impact: "BULLISH" | "BEARISH" | "NEUTRAL";
  explanation: string;
}

export interface PredictionSnapshot {
  predictionId: string;
  ticker: string;
  currentPrice: number;
  probUp: number;
  probDown: number;
  verdict: PredictionVerdict;
  entryPrice: number;
  targetPrice: number;
  stopLossPrice: number;
  riskRewardRatio: number;
  walkForwardAccuracy: number;
  forecastConeJson: ForecastConePoint[];
  mathDriversJson: MathDriver[];
  createdAt: string;
  // Optional metadata returned alongside prediction for chart rendering
  currency?: CurrencyPreference | string;
  companyName?: string;
  ohlcv?: OhlcvCandle[];
  lastFetchedAt?: string;
}

export interface PredictRequest {
  ticker: string;
}

// Paper Trades & Portfolio (05-data-model.md + 06-api-contract.md)
export interface PaperTrade {
  tradeId: string;
  userId: string;
  predictionId: string;
  ticker: string;
  direction: TradeDirection;
  quantity: number;
  entryPrice: number;
  targetPrice: number;
  stopLossPrice: number;
  exitPrice: number | null;
  investedAmount: number;
  realizedPnl: number | null;
  status: TradeStatus;
  openedAt: string;
  closedAt: string | null;
  // Live valuation fields for OPEN positions supplied by GET /api/v1/trades
  currentPrice?: number | null;
  unrealizedPnl?: number | null;
  unrealizedPnlPercent?: number | null;
  currentValue?: number | null;
  currency?: CurrencyPreference | string;
}

export interface PortfolioMetrics {
  availableCash: number;
  investedAmount: number;
  openPositionsValue: number;
  totalPortfolioValue: number;
  realizedPnl: number;
  unrealizedPnl: number;
  winRate: number;
  winningTrades: number;
  totalClosedTrades: number;
  currency: CurrencyPreference;
}

export interface TradesResponse {
  trades: PaperTrade[];
  metrics: PortfolioMetrics;
}

export interface CreateTradeRequest {
  ticker: string;
  direction: TradeDirection;
  investedAmount: number;
  predictionId: string;
}

export interface CloseTradeResponse {
  trade: PaperTrade;
  virtualBalance: number;
}

// Community Feed (05-data-model.md + 06-api-contract.md)
export interface Post {
  postId: string;
  userId: string;
  username?: string;
  predictionId: string;
  ticker: string;
  stance: PostStance;
  title: string;
  body: string;
  upvoteCount: number;
  hasUpvoted?: boolean;
  commentCount?: number;
  prediction?: PredictionSnapshot;
  createdAt: string;
  updatedAt: string;
}

export interface PostUpvote {
  upvoteId: string;
  postId: string;
  userId: string;
  createdAt: string;
}

export interface Comment {
  commentId: string;
  postId: string;
  userId: string;
  username?: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePostRequest {
  predictionId: string;
  ticker: string;
  stance: PostStance;
  title: string;
  body: string;
}

export interface CreateCommentRequest {
  body: string;
}

export interface PostsListResponse {
  posts: Post[];
  page: number;
  totalPages: number;
  total: number;
}
