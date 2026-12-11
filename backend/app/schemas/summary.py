from pydantic import BaseModel


class SummaryResponse(BaseModel):
    inbox_open: int
    actions_open: int
    waiting_for_open: int
    projects_active: int
    someday_active: int
    agenda_open: int
    notes_total: int
