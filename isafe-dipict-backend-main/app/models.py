from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, ConfigDict, Field


# --- Project ---
class ProjectBase(BaseModel):
    name: str
    description: Optional[str] = None


class ProjectCreateRequest(ProjectBase):
    pass


class ProjectUpdateRequest(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None


class Project(ProjectBase):
    id: str
    name: str
    description: Optional[str] = None
    createdAt: datetime
    updatedAt: datetime


# --- PNID ---
class PnidBase(BaseModel):
    sourceFilename: str
    pnidName: Optional[str] = None
    tags: list[str] = Field(default_factory=list)
    description: Optional[str] = None
    comment: Optional[str] = None


class PnidCreateRequest(PnidBase):
    pass


class PnidUpdateRequest(BaseModel):
    status: Optional[str] = None
    pnidName: Optional[str] = None
    tags: Optional[list[str]] = None
    description: Optional[str] = None
    comment: Optional[str] = None
    available: Optional[list[str]] = None
    pipelineStatus: Optional[dict[str, str]] = None
    pipelineTrace: Optional[dict[str, dict[str, Any]]] = None


class Pnid(PnidBase):
    id: str
    projectId: str
    status: str = "pending"
    available: list[str] = Field(default_factory=list)
    pipelineStatus: dict[str, str] = Field(default_factory=dict)
    pipelineTrace: dict[str, dict[str, Any]] = Field(default_factory=dict)
    createdAt: datetime
    updatedAt: datetime


class PnidListResponse(BaseModel):
    """List of P&IDs with pagination. Each item includes metadata, pipeline fields, and timestamps."""

    items: list[Pnid]
    total: int
    limit: int
    offset: int


class PnidBatchCreateResponse(BaseModel):
    """Response for single or batch P&ID create. One PNID per image."""

    items: list[Pnid]


class RunSummary(BaseModel):
    """Single run with id and status."""

    id: str
    status: str


class PnidDetail(Pnid):
    """PNID with normalized image and lists of runs per analysis type."""

    normalizedImage: Optional[str] = None
    imageUrl: Optional[str] = None
    componentSummaryRuns: list[RunSummary] = Field(default_factory=list)
    tagVerificationRuns: list[RunSummary] = Field(default_factory=list)
    vettingComplianceRuns: list[RunSummary] = Field(default_factory=list)


# --- Analysis runs / component-summary ---
class AnalysisRun(BaseModel):
    id: str
    projectId: str
    pnidId: str
    analysisType: str
    status: str
    createdAt: datetime
    startedAt: Optional[datetime] = None
    completedAt: Optional[datetime] = None
    reportPath: Optional[str] = None
    notes: Optional[str] = None


class AnalysisRunCreateRequest(BaseModel):
    analysisType: Optional[str] = None
    notes: Optional[str] = None


class ComponentUpdate(BaseModel):
    """Partial update for a single component inside the component-summary report."""

    model_config = ConfigDict(populate_by_name=True)

    component_id: str
    class_: Optional[str] = Field(default=None, alias="class")
    type: Optional[str] = None
    sub_type: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    comment: Optional[str] = None


class ComponentCreate(BaseModel):
    """Input for creating a new user-added component in component-summary report."""

    tag_id: str
    class_: str = Field(alias="class")
    type: str
    sub_type: str
    description: str
    comment: Optional[str] = None
    bounding_box: dict[str, Any]
    original_response: dict[str, Any]


class AnalysisRunUpdateRequest(BaseModel):
    status: Optional[str] = None
    reportPath: Optional[str] = None
    notes: Optional[str] = None
    componentUpdates: Optional[list[ComponentUpdate]] = None
    componentCreates: Optional[list[ComponentCreate]] = None
    componentDeletes: Optional[list[str]] = None


class AnalysisRunListResponse(BaseModel):
    items: list[AnalysisRun]
    total: int
    limit: int
    offset: int


class ComponentSummaryReport(BaseModel):
    """Component-summary report: task metadata + components list.

    We keep this flexible and align field names with the dummy JSON under
    data/dummy_response/comp_summary_dymmy.json.
    """

    metadata: dict[str, Any]
    components: list[dict[str, Any]]


class TagVerificationReport(BaseModel):
    status: str
    count: int
    results: list[dict[str, Any]] = Field(default_factory=list)


class TagVerificationIssueUpdate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    issue_id: str = Field(alias="Issue_ID")
    issue_type: Optional[str] = Field(default=None, alias="Issue Type")
    issue_description: Optional[str] = Field(default=None, alias="Issue Description")
    severity: Optional[str] = Field(default=None, alias="Severity")
    suggested_action: Optional[str] = Field(default=None, alias="Suggested Action")
    additional_comments: Optional[str] = Field(default=None, alias="Additional Comments")


class TagVerificationRunUpdateRequest(BaseModel):
    status: Optional[str] = None
    notes: Optional[str] = None
    issueUpdates: Optional[list[TagVerificationIssueUpdate]] = None


# --- Project-level combined component-summary ---
class PnidComponentSummaryStatus(BaseModel):
    pnidId: str
    runId: Optional[str] = None
    status: Optional[str] = None


class ProjectComponentsSummaryResponse(BaseModel):
    project: Project
    pnids: list[PnidComponentSummaryStatus] = Field(default_factory=list)
    components: list[dict[str, Any]] = Field(default_factory=list)


class PnidTagVerificationStatus(BaseModel):
    pnidId: str
    runId: Optional[str] = None
    status: Optional[str] = None


class ProjectTagVerificationAnalysisResponse(BaseModel):
    project: Project
    pnids: list[PnidTagVerificationStatus] = Field(default_factory=list)
    issues: list[dict[str, Any]] = Field(default_factory=list)
