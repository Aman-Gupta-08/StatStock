from typing import List, Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.enums import PostStance
from app.models.user import User
from app.schemas.common import ApiSuccessResponse, ok_response
from app.schemas.post import (
    CommentResponse,
    CreateCommentRequest,
    CreatePostRequest,
    PostResponse,
    PostsListResponse,
    UpvoteToggleResponse,
)
from app.services.auth_service import get_current_user, get_optional_current_user
from app.services.post_service import (
    create_comment_service,
    create_post_service,
    list_comments_service,
    list_posts_service,
    toggle_upvote_service,
)

router = APIRouter(prefix="/posts", tags=["Community Feed"])


@router.get(
    "",
    response_model=ApiSuccessResponse[PostsListResponse],
)
def list_posts(
    ticker: Optional[str] = Query(default=None, max_length=24),
    stance: Optional[PostStance] = Query(default=None),
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=10, ge=1, le=50),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    data = list_posts_service(
        db=db,
        ticker=ticker,
        stance=stance,
        page=page,
        page_size=pageSize,
        current_user=current_user,
    )
    return ok_response(data, message="Community posts retrieved")


@router.post(
    "",
    response_model=ApiSuccessResponse[PostResponse],
    status_code=status.HTTP_201_CREATED,
)
def create_post(
    payload: CreatePostRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    data = create_post_service(db, current_user, payload)
    return ok_response(data, message="Analysis post published")


@router.post(
    "/{postId}/upvote",
    response_model=ApiSuccessResponse[UpvoteToggleResponse],
)
def toggle_upvote(
    postId: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    data = toggle_upvote_service(db, current_user, postId)
    return ok_response(data, message="Post upvote updated")


@router.get(
    "/{postId}/comments",
    response_model=ApiSuccessResponse[List[CommentResponse]],
)
def list_comments(
    postId: str,
    db: Session = Depends(get_db),
):
    data = list_comments_service(db, postId)
    return ok_response(data, message="Comments retrieved")


@router.post(
    "/{postId}/comments",
    response_model=ApiSuccessResponse[CommentResponse],
    status_code=status.HTTP_201_CREATED,
)
def create_comment(
    postId: str,
    payload: CreateCommentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    data = create_comment_service(db, current_user, postId, payload)
    return ok_response(data, message="Comment added")
