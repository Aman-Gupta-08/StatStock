from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field

from app.models.enums import PostStance
from app.schemas.prediction import PredictionSnapshotOut


class CreatePostRequest(BaseModel):
    predictionId: str = Field(..., min_length=1, max_length=36)
    ticker: str = Field(..., min_length=1, max_length=24)
    stance: PostStance
    title: str = Field(..., min_length=3, max_length=200)
    body: str = Field(..., min_length=10, max_length=10000)


class PostResponse(BaseModel):
    postId: str
    userId: str
    username: Optional[str] = None
    predictionId: str
    ticker: str
    stance: PostStance
    title: str
    body: str
    upvoteCount: int
    hasUpvoted: bool = False
    commentCount: int = 0
    prediction: Optional[PredictionSnapshotOut] = None
    createdAt: datetime
    updatedAt: datetime


class PostsListResponse(BaseModel):
    posts: List[PostResponse]
    page: int
    totalPages: int
    total: int


class UpvoteToggleResponse(BaseModel):
    upvoteCount: int
    hasUpvoted: bool


class CreateCommentRequest(BaseModel):
    body: str = Field(..., min_length=1, max_length=2000)


class CommentResponse(BaseModel):
    commentId: str
    postId: str
    userId: str
    username: Optional[str] = None
    body: str
    createdAt: datetime
    updatedAt: datetime
