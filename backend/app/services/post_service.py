import html
import math
from typing import List, Optional

from sqlalchemy.orm import Session, joinedload

from app.engine.data_loader import normalize_ticker
from app.models.community import Comment, Post, PostUpvote
from app.models.enums import PostStance
from app.models.prediction import PredictionSnapshot
from app.models.user import User
from app.schemas.post import (
    CommentResponse,
    CreateCommentRequest,
    CreatePostRequest,
    PostResponse,
    PostsListResponse,
    UpvoteToggleResponse,
)
from app.services.exceptions import DomainError
from app.services.prediction_service import snapshot_model_to_out


def _sanitize_text(value: str) -> str:
    return html.escape(value.strip(), quote=False)


def _post_to_response(
    db: Session,
    post: Post,
    current_user: Optional[User] = None,
) -> PostResponse:
    has_upvoted = False
    if current_user is not None:
        has_upvoted = (
            db.query(PostUpvote)
            .filter(
                PostUpvote.post_id == post.post_id,
                PostUpvote.user_id == current_user.user_id,
            )
            .first()
            is not None
        )

    comment_count = (
        db.query(Comment).filter(Comment.post_id == post.post_id).count()
    )
    prediction_out = (
        snapshot_model_to_out(post.prediction) if post.prediction is not None else None
    )

    return PostResponse(
        postId=post.post_id,
        userId=post.user_id,
        username=post.user.username if post.user is not None else None,
        predictionId=post.prediction_id,
        ticker=post.ticker,
        stance=post.stance,
        title=post.title,
        body=post.body,
        upvoteCount=post.upvote_count,
        hasUpvoted=has_upvoted,
        commentCount=comment_count,
        prediction=prediction_out,
        createdAt=post.created_at,
        updatedAt=post.updated_at,
    )


def list_posts_service(
    db: Session,
    ticker: Optional[str] = None,
    stance: Optional[PostStance] = None,
    page: int = 1,
    page_size: int = 10,
    current_user: Optional[User] = None,
) -> PostsListResponse:
    query = db.query(Post).options(
        joinedload(Post.user),
        joinedload(Post.prediction),
    )

    if ticker and ticker.strip():
        query = query.filter(Post.ticker.ilike(f"%{ticker.strip().upper()}%"))
    if stance is not None:
        query = query.filter(Post.stance == stance)

    total = query.count()
    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
    safe_page = max(1, page)
    offset = (safe_page - 1) * page_size

    rows = (
        query.order_by(Post.created_at.desc())
        .offset(offset)
        .limit(page_size)
        .all()
    )

    return PostsListResponse(
        posts=[_post_to_response(db, row, current_user) for row in rows],
        page=safe_page,
        totalPages=total_pages,
        total=total,
    )


def create_post_service(
    db: Session, user: User, payload: CreatePostRequest
) -> PostResponse:
    ticker = normalize_ticker(payload.ticker)
    prediction = (
        db.query(PredictionSnapshot)
        .filter(PredictionSnapshot.prediction_id == payload.predictionId)
        .first()
    )
    if prediction is None:
        raise DomainError(
            status_code=404,
            code="PREDICTION_NOT_FOUND",
            message=f"Prediction snapshot '{payload.predictionId}' was not found.",
        )
    if prediction.ticker != ticker:
        raise DomainError(
            status_code=400,
            code="TICKER_MISMATCH",
            message=f"Prediction snapshot belongs to '{prediction.ticker}', not '{ticker}'.",
            fields={"ticker": "Does not match linked predictionId"},
        )

    post = Post(
        user_id=user.user_id,
        prediction_id=prediction.prediction_id,
        ticker=ticker,
        stance=payload.stance,
        title=_sanitize_text(payload.title),
        body=_sanitize_text(payload.body),
        upvote_count=0,
    )
    db.add(post)
    db.commit()
    db.refresh(post)
    return _post_to_response(db, post, current_user=user)


def toggle_upvote_service(
    db: Session, user: User, post_id: str
) -> UpvoteToggleResponse:
    post = db.query(Post).filter(Post.post_id == post_id).first()
    if post is None:
        raise DomainError(
            status_code=404,
            code="POST_NOT_FOUND",
            message=f"Post '{post_id}' was not found.",
        )

    existing = (
        db.query(PostUpvote)
        .filter(
            PostUpvote.post_id == post_id,
            PostUpvote.user_id == user.user_id,
        )
        .first()
    )

    if existing is not None:
        db.delete(existing)
        post.upvote_count = max(0, post.upvote_count - 1)
        has_upvoted = False
    else:
        db.add(PostUpvote(post_id=post_id, user_id=user.user_id))
        post.upvote_count = post.upvote_count + 1
        has_upvoted = True

    db.commit()
    db.refresh(post)
    return UpvoteToggleResponse(
        upvoteCount=post.upvote_count,
        hasUpvoted=has_upvoted,
    )


def list_comments_service(db: Session, post_id: str) -> List[CommentResponse]:
    post = db.query(Post).filter(Post.post_id == post_id).first()
    if post is None:
        raise DomainError(
            status_code=404,
            code="POST_NOT_FOUND",
            message=f"Post '{post_id}' was not found.",
        )

    comments = (
        db.query(Comment)
        .options(joinedload(Comment.user))
        .filter(Comment.post_id == post_id)
        .order_by(Comment.created_at.asc())
        .all()
    )
    return [
        CommentResponse(
            commentId=c.comment_id,
            postId=c.post_id,
            userId=c.user_id,
            username=c.user.username if c.user is not None else None,
            body=c.body,
            createdAt=c.created_at,
            updatedAt=c.updated_at,
        )
        for c in comments
    ]


def create_comment_service(
    db: Session, user: User, post_id: str, payload: CreateCommentRequest
) -> CommentResponse:
    post = db.query(Post).filter(Post.post_id == post_id).first()
    if post is None:
        raise DomainError(
            status_code=404,
            code="POST_NOT_FOUND",
            message=f"Post '{post_id}' was not found.",
        )

    comment = Comment(
        post_id=post_id,
        user_id=user.user_id,
        body=_sanitize_text(payload.body),
    )
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return CommentResponse(
        commentId=comment.comment_id,
        postId=comment.post_id,
        userId=comment.user_id,
        username=user.username,
        body=comment.body,
        createdAt=comment.created_at,
        updatedAt=comment.updated_at,
    )
