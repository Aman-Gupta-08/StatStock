from app.engine import data_loader
from app.engine.data_loader import TickerNotFoundError
from app.services import trade_service
from tests.conftest import make_synthetic_ohlcv


def _register_and_get_headers(client, username: str, email: str) -> dict:
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "username": username,
            "email": email,
            "password": "StrongPassword123",
            "currencyPreference": "INR",
        },
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["success"] is True
    token = body["data"]["accessToken"]
    return {"Authorization": f"Bearer {token}"}


def test_health_and_auth_lifecycle(client):
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json()["success"] is True
    assert health.json()["data"]["status"] == "ok"

    headers = _register_and_get_headers(client, "quant_trader", "trader@example.com")

    me_resp = client.get("/api/v1/auth/me", headers=headers)
    assert me_resp.status_code == 200
    me_data = me_resp.json()["data"]
    assert me_data["user"]["virtualBalance"] == 100000.0
    assert me_data["wallet"]["availableCash"] == 100000.0
    assert me_data["wallet"]["currency"] == "INR"

    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "trader@example.com", "password": "StrongPassword123"},
    )
    assert login_resp.status_code == 200
    assert login_resp.json()["data"]["accessToken"]


def test_predict_trades_and_community_end_to_end(client, monkeypatch):
    synthetic_df = make_synthetic_ohlcv(n_days=360, seed=55)

    def fake_fetch(ticker: str, period: str = "3y"):
        if ticker == "INVALIDTICKER":
            raise TickerNotFoundError(ticker)
        return synthetic_df, {
            "shortName": "Reliance Industries",
            "currency": "INR",
            "exchange": "NSI",
            "trailingPE": 24.5,
        }

    monkeypatch.setattr(data_loader, "_fetch_from_yfinance", fake_fetch)

    # 1. Invalid ticker returns standard error envelope
    bad_resp = client.post("/api/v1/predict", json={"ticker": "INVALIDTICKER"})
    assert bad_resp.status_code == 404
    bad_json = bad_resp.json()
    assert bad_json["success"] is False
    assert bad_json["error"]["code"] == "TICKER_NOT_FOUND"

    # 2. Valid prediction returns calibrated StackingClassifier snapshot + OHLCV + cone
    pred_resp = client.post("/api/v1/predict", json={"ticker": "RELIANCE.NS"})
    assert pred_resp.status_code == 200
    pred = pred_resp.json()["data"]
    prediction_id = pred["predictionId"]
    assert pred["ticker"] == "RELIANCE.NS"
    assert abs((pred["probUp"] + pred["probDown"]) - 1.0) < 1e-4
    assert len(pred["forecastConeJson"]) == 7
    assert len(pred["mathDriversJson"]) >= 5
    assert len(pred["ohlcv"]) == 360

    get_pred = client.get(f"/api/v1/predictions/{prediction_id}")
    assert get_pred.status_code == 200
    assert get_pred.json()["data"]["predictionId"] == prediction_id

    # 3. Paper Trading ACID lifecycle
    user_a_headers = _register_and_get_headers(client, "alice_quant", "alice@example.com")
    user_b_headers = _register_and_get_headers(client, "bob_quant", "bob@example.com")

    entry_price = float(synthetic_df["Close"].iloc[-1])
    monkeypatch.setattr(trade_service, "get_latest_price", lambda ticker, db=None: entry_price)

    # Insufficient funds rejected cleanly
    over_trade = client.post(
        "/api/v1/trades",
        headers=user_a_headers,
        json={
            "ticker": "RELIANCE.NS",
            "direction": "LONG",
            "investedAmount": 500000.0,
            "predictionId": prediction_id,
        },
    )
    assert over_trade.status_code == 400
    assert over_trade.json()["error"]["code"] == "INSUFFICIENT_FUNDS"

    # Open valid LONG paper trade
    open_resp = client.post(
        "/api/v1/trades",
        headers=user_a_headers,
        json={
            "ticker": "RELIANCE.NS",
            "direction": "LONG",
            "investedAmount": 20000.0,
            "predictionId": prediction_id,
        },
    )
    assert open_resp.status_code == 201
    opened_trade = open_resp.json()["data"]["trade"]
    trade_id = opened_trade["tradeId"]
    assert abs(open_resp.json()["data"]["virtualBalance"] - 80000.0) < 1e-2

    # User B cannot close User A's trade
    forbidden = client.post(f"/api/v1/trades/{trade_id}/close", headers=user_b_headers)
    assert forbidden.status_code == 403
    assert forbidden.json()["error"]["code"] == "FORBIDDEN"

    # Price appreciates by +10% and User A closes trade
    exit_price = entry_price * 1.10
    monkeypatch.setattr(trade_service, "get_latest_price", lambda ticker, db=None: exit_price)

    close_resp = client.post(f"/api/v1/trades/{trade_id}/close", headers=user_a_headers)
    assert close_resp.status_code == 200
    closed_data = close_resp.json()["data"]
    assert closed_data["trade"]["realizedPnl"] > 1900.0
    assert closed_data["virtualBalance"] > 101900.0

    trades_list = client.get("/api/v1/trades", headers=user_a_headers)
    assert trades_list.status_code == 200
    metrics = trades_list.json()["data"]["metrics"]
    assert metrics["totalClosedTrades"] == 1
    assert metrics["winningTrades"] == 1
    assert metrics["winRate"] == 100.0

    # 4. Community Feed: create post, filter, upvote toggle, comments
    post_resp = client.post(
        "/api/v1/posts",
        headers=user_a_headers,
        json={
            "predictionId": prediction_id,
            "ticker": "RELIANCE.NS",
            "stance": "BULLISH",
            "title": "Strong OLS trend & positive GARCH risk-reward on RELIANCE.NS",
            "body": "Walk-forward StackingClassifier and 2000-path GBM show favorable upside.",
        },
    )
    assert post_resp.status_code == 201
    post_id = post_resp.json()["data"]["postId"]

    feed_resp = client.get("/api/v1/posts?ticker=RELIANCE&stance=BULLISH&page=1")
    assert feed_resp.status_code == 200
    feed_data = feed_resp.json()["data"]
    assert feed_data["total"] == 1
    assert feed_data["posts"][0]["prediction"]["predictionId"] == prediction_id

    up1 = client.post(f"/api/v1/posts/{post_id}/upvote", headers=user_b_headers)
    assert up1.status_code == 200
    assert up1.json()["data"] == {"upvoteCount": 1, "hasUpvoted": True}

    up2 = client.post(f"/api/v1/posts/{post_id}/upvote", headers=user_b_headers)
    assert up2.status_code == 200
    assert up2.json()["data"] == {"upvoteCount": 0, "hasUpvoted": False}

    cmt_post = client.post(
        f"/api/v1/posts/{post_id}/comments",
        headers=user_b_headers,
        json={"body": "Solid walk-forward validation and stop-loss discipline!"},
    )
    assert cmt_post.status_code == 201

    cmt_list = client.get(f"/api/v1/posts/{post_id}/comments")
    assert cmt_list.status_code == 200
    assert len(cmt_list.json()["data"]) == 1
