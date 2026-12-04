from typing import Dict, Generic, List, Optional, TypeVar, Union

from pydantic import BaseModel

T = TypeVar("T")


class ApiSuccessResponse(BaseModel, Generic[T]):
    success: bool = True
    data: T
    message: str = "Operation completed"


class ApiErrorDetail(BaseModel):
    code: str
    message: str
    fields: Dict[str, Union[str, List[str]]] = {}


class ApiErrorResponse(BaseModel):
    success: bool = False
    error: ApiErrorDetail


def ok_response(data: T, message: str = "Operation completed") -> Dict[str, object]:
    """Build standard success envelope matching docs/06-api-contract.md."""
    return {"success": True, "data": data, "message": message}
