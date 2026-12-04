from typing import Dict, List, Optional, Union


class DomainError(Exception):
    """Structured domain exception converted to standard 06-api-contract.md error JSON."""

    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        fields: Optional[Dict[str, Union[str, List[str]]]] = None,
    ) -> None:
        self.status_code = status_code
        self.code = code
        self.message = message
        self.fields = fields or {}
        super().__init__(message)
