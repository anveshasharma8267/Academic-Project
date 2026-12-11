"""Government Monitoring Portal REST endpoints strictly scoped to femsense_welfare and jurisdiction."""

from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.database import get_welfare_db
from app.middleware.auth import require_government_role
from app.models.welfare_models import (
    Activity,
    Attendance,
    DistributionRecord,
    Evidence,
    GovernmentAccount,
    NgoProfile,
    VerificationLog,
)
from app.schemas.auth import AuthenticatedActor
from app.schemas.government import (
    GovActivityDetail,
    GovActivityStatusUpdate,
    GovActivitySummary,
    GovDashboardResponse,
    GovEvidenceItem,
    GovNgoSummary,
    GovReportResponse,
    GovVerificationItem,
)
from app.services.audit_service import log_welfare_event
from app.services.report_service import (
    build_government_dashboard,
    build_government_reports,
    generate_safe_csv,
    query_filtered_activities,
)
from app.services.storage_service import get_storage_adapter

router = APIRouter(prefix="/api/gov", tags=["Government Monitoring Portal"])


def _ensure_in_jurisdiction(actor: AuthenticatedActor, state: str, district: str) -> None:
    if (actor.assigned_state or "").strip().lower() != state.strip().lower():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Record falls outside your assigned state jurisdiction.",
        )
    if (
        actor.assigned_district
        and actor.assigned_district.strip()
        and actor.assigned_district.strip().lower() != district.strip().lower()
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Record falls outside your assigned district jurisdiction.",
        )


@router.get("/dashboard", response_model=GovDashboardResponse)
def get_gov_dashboard(
    actor: AuthenticatedActor = Depends(require_government_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> GovDashboardResponse:
    """Return real MySQL monitoring statistics scoped to official's jurisdiction."""
    return build_government_dashboard(welfare_db, actor)


@router.get("/ngos", response_model=list[GovNgoSummary])
def list_ngos(
    district: str | None = Query(default=None),
    search: str | None = Query(default=None),
    actor: AuthenticatedActor = Depends(require_government_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> list[GovNgoSummary]:
    """List NGOs operating within official's assigned state/district jurisdiction."""
    stmt = select(NgoProfile).where(
        func.lower(NgoProfile.state) == (actor.assigned_state or "").strip().lower()
    )
    if actor.assigned_district and actor.assigned_district.strip():
        stmt = stmt.where(
            func.lower(NgoProfile.district) == actor.assigned_district.strip().lower()
        )
    elif district and district.strip():
        stmt = stmt.where(func.lower(NgoProfile.district) == district.strip().lower())

    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            NgoProfile.ngo_name.ilike(term) | NgoProfile.registration_number.ilike(term)
        )

    ngos = list(welfare_db.scalars(stmt.order_by(NgoProfile.ngo_name.asc())))
    if not ngos:
        return []

    ngo_ids = [n.ngo_id for n in ngos]
    att_subq = (
        select(
            Attendance.activity_id.label("activity_id"),
            func.coalesce(func.sum(Attendance.attendees_recorded), 0).label("logged_att"),
        )
        .group_by(Attendance.activity_id)
        .subquery()
    )
    dist_subq = (
        select(
            DistributionRecord.activity_id.label("activity_id"),
            func.coalesce(func.sum(DistributionRecord.pads_distributed), 0).label("pads_total"),
        )
        .group_by(DistributionRecord.activity_id)
        .subquery()
    )
    eff_att = case(
        (func.coalesce(att_subq.c.logged_att, 0) > 0, att_subq.c.logged_att),
        else_=Activity.participant_count,
    )
    pads_expr = func.coalesce(dist_subq.c.pads_total, 0)

    agg_rows = welfare_db.execute(
        select(
            Activity.ngo_id,
            func.count(Activity.activity_id),
            func.coalesce(func.sum(case((Activity.status == "APPROVED", 1), else_=0)), 0),
            func.coalesce(func.sum(case((Activity.status == "PENDING", 1), else_=0)), 0),
            func.coalesce(func.sum(case((Activity.status == "APPROVED", eff_att), else_=0)), 0),
            func.coalesce(func.sum(case((Activity.status == "APPROVED", pads_expr), else_=0)), 0),
        )
        .outerjoin(att_subq, att_subq.c.activity_id == Activity.activity_id)
        .outerjoin(dist_subq, dist_subq.c.activity_id == Activity.activity_id)
        .where(Activity.ngo_id.in_(ngo_ids), Activity.status != "DRAFT")
        .group_by(Activity.ngo_id)
    ).all()
    agg_map = {r[0]: r for r in agg_rows}

    result: list[GovNgoSummary] = []
    for n in ngos:
        stats = agg_map.get(n.ngo_id)
        result.append(
            GovNgoSummary(
                ngo_id=n.ngo_id,
                ngo_name=n.ngo_name,
                registration_number=n.registration_number,
                email=n.email,
                phone=n.phone,
                state=n.state,
                district=n.district,
                address=n.address,
                verification_status=n.verification_status,
                total_submitted_activities=int(stats[1]) if stats else 0,
                approved_activities=int(stats[2]) if stats else 0,
                pending_activities=int(stats[3]) if stats else 0,
                total_approved_participants=int(stats[4]) if stats else 0,
                total_approved_pads=int(stats[5]) if stats else 0,
            )
        )
    return result


@router.get("/events", response_model=list[GovActivitySummary])
def list_gov_events(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    district: str | None = Query(default=None),
    ngo_id: int | None = Query(default=None),
    activity_type: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    actor: AuthenticatedActor = Depends(require_government_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> list[GovActivitySummary]:
    """List submitted NGO activities in jurisdiction with multi-criteria filters."""
    return query_filtered_activities(
        welfare_db,
        actor,
        start_date=start_date,
        end_date=end_date,
        district=district,
        ngo_id=ngo_id,
        activity_type=activity_type,
        status_filter=status_filter,
        search=search,
        limit=limit,
        offset=offset,
    )


@router.get("/events/{activity_id}", response_model=GovActivityDetail)
def get_gov_event_detail(
    activity_id: int,
    actor: AuthenticatedActor = Depends(require_government_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> GovActivityDetail:
    """Return submitted activity detail, aggregate metrics, evidence, and verification history."""
    act = welfare_db.get(Activity, activity_id)
    if act is None or act.status == "DRAFT":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Submitted activity not found.")
    _ensure_in_jurisdiction(actor, act.state, act.district)

    ngo = welfare_db.get(NgoProfile, act.ngo_id)
    logged_att, unique_att = welfare_db.execute(
        select(
            func.coalesce(func.sum(Attendance.attendees_recorded), 0),
            func.coalesce(
                func.sum(
                    func.if_(Attendance.is_unique_beneficiary, Attendance.attendees_recorded, 0)
                ),
                0,
            ),
        ).where(Attendance.activity_id == act.activity_id)
    ).one()
    pads_total = int(
        welfare_db.scalar(
            select(func.coalesce(func.sum(DistributionRecord.pads_distributed), 0)).where(
                DistributionRecord.activity_id == act.activity_id
            )
        )
        or 0
    )
    ev_rows = list(
        welfare_db.scalars(
            select(Evidence)
            .where(Evidence.activity_id == act.activity_id)
            .order_by(Evidence.evidence_id.desc())
        )
    )
    ver_rows = welfare_db.execute(
        select(VerificationLog, GovernmentAccount.full_name)
        .join(GovernmentAccount, GovernmentAccount.government_id == VerificationLog.government_id)
        .where(VerificationLog.activity_id == act.activity_id)
        .order_by(VerificationLog.verified_at.desc())
    ).all()

    logged_att_int = int(logged_att or 0)
    eff_att = logged_att_int if logged_att_int > 0 else act.participant_count
    eff_unique = int(unique_att or 0) if logged_att_int > 0 else act.participant_count

    return GovActivityDetail(
        activity_id=act.activity_id,
        ngo_id=act.ngo_id,
        ngo_name=ngo.ngo_name if ngo else "Unknown NGO",
        event_title=act.event_title,
        activity_type=act.activity_type,
        description=act.description,
        event_date=act.event_date,
        event_time=act.event_time,
        state=act.state,
        district=act.district,
        city_or_village=act.city_or_village,
        venue=act.venue,
        latitude=float(act.latitude) if act.latitude is not None else None,
        longitude=float(act.longitude) if act.longitude is not None else None,
        location_source=act.location_source,
        gps_accuracy=float(act.gps_accuracy) if act.gps_accuracy is not None else None,
        participant_count=eff_att,
        unique_beneficiaries_total=eff_unique,
        pads_distributed_total=pads_total,
        evidence_count=len(ev_rows),
        status=act.status,
        rejection_reason=act.rejection_reason,
        submitted_at=act.submitted_at,
        notes=act.notes,
        evidence_items=[
            GovEvidenceItem(
                evidence_id=e.evidence_id,
                file_name=e.file_name,
                file_type=e.file_type,
                file_size=e.file_size,
                uploaded_at=e.uploaded_at,
                download_url=f"/api/gov/evidence/{e.evidence_id}/file",
            )
            for e in ev_rows
        ],
        verification_logs=[
            GovVerificationItem(
                verification_id=v.verification_id,
                government_id=v.government_id,
                reviewer_name=rev_name,
                previous_status=v.previous_status,
                updated_status=v.updated_status,
                remarks=v.remarks,
                verified_at=v.verified_at,
            )
            for v, rev_name in ver_rows
        ],
    )


@router.get("/evidence/{evidence_id}/file")
def download_gov_evidence(
    evidence_id: int,
    actor: AuthenticatedActor = Depends(require_government_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> Response:
    """Serve uploaded activity evidence strictly for submitted activities inside official's jurisdiction."""
    ev = welfare_db.get(Evidence, evidence_id)
    if ev is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence item not found.")
    act = welfare_db.get(Activity, ev.activity_id)
    if act is None or act.status == "DRAFT":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence item unavailable.")
    _ensure_in_jurisdiction(actor, act.state, act.district)

    content = get_storage_adapter().read_bytes(ev.file_path)
    return Response(
        content=content,
        media_type=ev.file_type,
        headers={"Content-Disposition": f'inline; filename="{ev.file_name}"'},
    )


@router.patch("/events/{activity_id}/status", response_model=GovActivitySummary)
def verify_activity_status(
    activity_id: int,
    payload: GovActivityStatusUpdate,
    actor: AuthenticatedActor = Depends(require_government_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> GovActivitySummary:
    """Approve or reject a submitted activity inside an atomic database transaction."""
    act = welfare_db.get(Activity, activity_id)
    if act is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Activity not found.")
    _ensure_in_jurisdiction(actor, act.state, act.district)

    if act.status != "PENDING":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only PENDING activities can be verified (current status: {act.status}).",
        )

    previous_status = act.status
    act.status = payload.status
    act.rejection_reason = payload.remarks.strip() if payload.status == "REJECTED" and payload.remarks else None

    verification_entry = VerificationLog(
        activity_id=act.activity_id,
        government_id=actor.id,
        previous_status=previous_status,
        updated_status=payload.status,
        remarks=payload.remarks.strip() if payload.remarks else None,
        verified_at=datetime.now(timezone.utc).replace(tzinfo=None),
    )
    welfare_db.add(verification_entry)
    log_welfare_event(
        welfare_db,
        actor_role="GOVERNMENT",
        actor_id=actor.id,
        action=f"ACTIVITY_{payload.status}",
        resource_type="activity",
        resource_id=str(act.activity_id),
        details=f"{previous_status} -> {payload.status}",
    )
    welfare_db.commit()

    rows = query_filtered_activities(welfare_db, actor, limit=500)
    matched = next((r for r in rows if r.activity_id == act.activity_id), None)
    if matched is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Activity unavailable.")
    return matched


@router.get("/reports", response_model=GovReportResponse)
def get_gov_reports(
    granularity: str = Query(default="daily", pattern="^(daily|weekly|monthly)$"),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    district: str | None = Query(default=None),
    ngo_id: int | None = Query(default=None),
    activity_type: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    actor: AuthenticatedActor = Depends(require_government_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> GovReportResponse:
    """Return SQL-aggregated analytics reports with custom filters."""
    return build_government_reports(
        welfare_db,
        actor,
        granularity=granularity,
        start_date=start_date,
        end_date=end_date,
        district=district,
        ngo_id=ngo_id,
        activity_type=activity_type,
        status_filter=status_filter,
    )


@router.get("/export")
def export_gov_csv(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    district: str | None = Query(default=None),
    ngo_id: int | None = Query(default=None),
    activity_type: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    actor: AuthenticatedActor = Depends(require_government_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> Response:
    """Export filtered activity summary CSV protected against formula injection."""
    rows = query_filtered_activities(
        welfare_db,
        actor,
        start_date=start_date,
        end_date=end_date,
        district=district,
        ngo_id=ngo_id,
        activity_type=activity_type,
        status_filter=status_filter,
        limit=2000,
    )
    csv_body = generate_safe_csv(rows)
    log_welfare_event(
        welfare_db,
        actor_role="GOVERNMENT",
        actor_id=actor.id,
        action="CSV_EXPORT",
        resource_type="report",
        details=f"rows={len(rows)}",
    )
    welfare_db.commit()
    return Response(
        content=csv_body,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="femsense_welfare_report.csv"'},
    )
