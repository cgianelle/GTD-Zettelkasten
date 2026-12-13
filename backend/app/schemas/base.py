from typing import Any, ClassVar

from pydantic import BaseModel, model_validator


class PatchSchema(BaseModel):
    """Base for PATCH bodies.

    Handlers apply only the fields the client actually sent (``exclude_unset``), so a nullable
    field can be cleared by sending ``null``. Sending ``null`` for a field that is NOT NULL in
    the database is rejected here with a 422 instead of surfacing as a database error.
    """

    nullable_fields: ClassVar[frozenset[str]] = frozenset()

    @model_validator(mode="after")
    def _reject_null_for_required_fields(self) -> "PatchSchema":
        for name in self.model_fields_set:
            value: Any = getattr(self, name)
            if value is None and name not in self.nullable_fields:
                raise ValueError(f"{name} cannot be null")
        return self
