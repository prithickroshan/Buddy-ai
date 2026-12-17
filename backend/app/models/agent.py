"""Agent task, step progress, and execution audit log ORM models."""

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.database.base import Base
from app.models.user import _utcnow, _uuid


class AgentTask(Base):
    """Persistent multi-turn autonomous agent task scoped to a user."""

    __tablename__ = "agent_tasks"

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    conversation_id = Column(
        String(36),
        ForeignKey("conversations.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    task_type = Column(String(60), default="train_booking", nullable=False, index=True)
    task_status = Column(String(40), default="planning", nullable=False)
    current_step = Column(String(120), default="Understanding request", nullable=False)
    state_json = Column(Text, default="{}", nullable=False)
    confirmation_status = Column(String(40), default="none", nullable=False)
    result_summary = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    steps = relationship(
        "AgentTaskStep",
        back_populates="task",
        order_by="AgentTaskStep.step_number",
        cascade="all, delete-orphan",
    )


class AgentTaskStep(Base):
    """Individual progress step within an AgentTask."""

    __tablename__ = "agent_task_steps"

    id = Column(String(36), primary_key=True, default=_uuid)
    task_id = Column(String(36), ForeignKey("agent_tasks.id", ondelete="CASCADE"), nullable=False, index=True)
    step_number = Column(Integer, nullable=False)
    title = Column(String(160), nullable=False)
    status = Column(String(30), default="pending", nullable=False)
    detail = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)

    task = relationship("AgentTask", back_populates="steps")


class AgentExecutionLog(Base):
    """Audit log for every registered tool execution."""

    __tablename__ = "agent_execution_logs"

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    task_id = Column(String(36), ForeignKey("agent_tasks.id", ondelete="SET NULL"), nullable=True, index=True)
    tool_name = Column(String(80), nullable=False, index=True)
    risk_level = Column(String(30), nullable=False)
    input_summary = Column(Text, nullable=True)
    output_summary = Column(Text, nullable=True)
    status = Column(String(30), default="success", nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)


class ConnectedIntegration(Base):
    """User-connected external service integration (credentials encrypted)."""

    __tablename__ = "connected_integrations"

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    provider = Column(String(60), nullable=False, index=True)
    category = Column(String(40), nullable=False)  # travel | email | calendar | shopping | browser
    account_label = Column(String(120), nullable=True)
    status = Column(String(30), default="connected", nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)


class IntegrationPermission(Base):
    """Granular permission grants for connected integrations."""

    __tablename__ = "integration_permissions"

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    integration_id = Column(
        String(36),
        ForeignKey("connected_integrations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    scope = Column(String(80), nullable=False)
    is_allowed = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
