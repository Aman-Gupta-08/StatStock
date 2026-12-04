import type {
  ApiErrorDetail,
  ApiResponse,
  AuthMeResponse,
  AuthTokenResponse,
  CloseTradeResponse,
  Comment,
  CreateCommentRequest,
  CreatePostRequest,
  CreateTradeRequest,
  LoginRequest,
  Post,
  PostStance,
  PostsListResponse,
  PredictionSnapshot,
  PredictRequest,
  RegisterRequest,
  StockSearchItem,
  TradesResponse,
} from "@/types/api";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ||
  "http://localhost:8000/api/v1";

const TOKEN_STORAGE_KEY = "quantpulse_access_token";

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;
  readonly fields?: Record<string, string | string[]>;

  constructor(detail: ApiErrorDetail, status = 400) {
    super(detail.message);
    this.name = "ApiClientError";
    this.code = detail.code;
    this.status = status;
    this.fields = detail.fields;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access restrictions
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      credentials: "include",
    });
  } catch (err) {
    throw new ApiClientError(
      {
        code: "NETWORK_ERROR",
        message:
          err instanceof Error
            ? `Unable to reach QuantPulse API: ${err.message}`
            : "Unable to reach QuantPulse API",
      },
      0
    );
  }

  let payload: ApiResponse<T> | null = null;
  try {
    payload = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new ApiClientError(
      {
        code: "INVALID_RESPONSE",
        message: `Unexpected server response (HTTP ${response.status})`,
      },
      response.status
    );
  }

  if (!response.ok || !payload.success) {
    if (payload && !payload.success && payload.error) {
      throw new ApiClientError(payload.error, response.status);
    }
    throw new ApiClientError(
      {
        code: "HTTP_ERROR",
        message: `Request failed with status ${response.status}`,
      },
      response.status
    );
  }

  return payload.data;
}

export const api = {
  auth: {
    register(body: RegisterRequest): Promise<AuthTokenResponse> {
      return request<AuthTokenResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify(body),
      });
    },
    login(body: LoginRequest): Promise<AuthTokenResponse> {
      return request<AuthTokenResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify(body),
      });
    },
    me(): Promise<AuthMeResponse> {
      return request<AuthMeResponse>("/auth/me");
    },
  },

  stocks: {
    search(query: string): Promise<StockSearchItem[]> {
      const params = new URLSearchParams({ q: query });
      return request<StockSearchItem[]>(`/stocks/search?${params.toString()}`);
    },
  },

  predictions: {
    run(body: PredictRequest): Promise<PredictionSnapshot> {
      return request<PredictionSnapshot>("/predict", {
        method: "POST",
        body: JSON.stringify(body),
      });
    },
    getById(predictionId: string): Promise<PredictionSnapshot> {
      return request<PredictionSnapshot>(
        `/predictions/${encodeURIComponent(predictionId)}`
      );
    },
  },

  trades: {
    list(): Promise<TradesResponse> {
      return request<TradesResponse>("/trades");
    },
    create(body: CreateTradeRequest): Promise<CloseTradeResponse> {
      return request<CloseTradeResponse>("/trades", {
        method: "POST",
        body: JSON.stringify(body),
      });
    },
    close(tradeId: string): Promise<CloseTradeResponse> {
      return request<CloseTradeResponse>(
        `/trades/${encodeURIComponent(tradeId)}/close`,
        {
          method: "POST",
        }
      );
    },
  },

  posts: {
    list(params?: {
      ticker?: string;
      stance?: PostStance | "";
      page?: number;
    }): Promise<PostsListResponse> {
      const qs = new URLSearchParams();
      if (params?.ticker) qs.set("ticker", params.ticker);
      if (params?.stance) qs.set("stance", params.stance);
      qs.set("page", String(params?.page ?? 1));
      return request<PostsListResponse>(`/posts?${qs.toString()}`);
    },
    create(body: CreatePostRequest): Promise<Post> {
      return request<Post>("/posts", {
        method: "POST",
        body: JSON.stringify(body),
      });
    },
    toggleUpvote(postId: string): Promise<{ upvoteCount: number; hasUpvoted: boolean }> {
      return request<{ upvoteCount: number; hasUpvoted: boolean }>(
        `/posts/${encodeURIComponent(postId)}/upvote`,
        { method: "POST" }
      );
    },
    listComments(postId: string): Promise<Comment[]> {
      return request<Comment[]>(
        `/posts/${encodeURIComponent(postId)}/comments`
      );
    },
    createComment(postId: string, body: CreateCommentRequest): Promise<Comment> {
      return request<Comment>(
        `/posts/${encodeURIComponent(postId)}/comments`,
        {
          method: "POST",
          body: JSON.stringify(body),
        }
      );
    },
  },
};
