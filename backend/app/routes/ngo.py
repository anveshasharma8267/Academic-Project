"""NGO Field Portal REST endpoints strictly scoped to femsense_welfare and owning ngo_id."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_welfare_db
from app.middleware.auth import require_ngo_role
from app.models.welfare_models import (
    Activity,
    Attendance,
    DistributionRecord,
    Evidence,
    NgoAccount,
    NgoProfile,
    VerificationLog,
)
from app.schemas.auth import AuthenticatedActor
from app.schemas.common import MessageResponse
from app.schemas.ngo import (
    ActivityCreate,
    ActivityDetailResponse,
    ActivityResponse,
    ActivityUpdate,
    AttendanceCreate,
    AttendanceResponse,
    DistributionCreate,
    DistributionResponse,
    EvidenceResponse,
    NgoDashboardResponse,
    NgoProfileResponse,
    NgoTrendPoint,
    VerificationLogResponse,
)
from app.services.audit_service import log_welfare_event
from app.services.storage_service import get_storage_adapter, process_and_store_evidence_image

router = APIRouter(prefix="/api/ngo", tags=["NGO Field Portal"])


def _get_owned_activity(db: Session, activity_id: int, ngo_id: int) -> Activity:
    activity = db.get(Activity, activity_id)
    if activity is None or activity.ngo_id != ngo_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Activity not found.")
    return activity


def _ensure_editable(activity: Activity) -> None:
    if activity.status not in ("DRAFT", "REJECTED"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Activities with status '{activity.status}' cannot be modified.",
        )


def _activity_aggregates(db: Session, activity_ids: list[int]) -> tuple[dict[int, tuple[int, int]], dict[int, int], dict[int, int]]:
    if not activity_ids:
        return {}, {}, {}

    att_rows = db.execute(
        select(
            Attendance.activity_id,
            func.coalesce(func.sum(Attendance.attendees_recorded), 0),
            func.coalesce(
                func.sum(
                    func.if_(Attendance.is_unique_beneficiary, Attendance.attendees_recorded, 0)
                ),
                0,
            ),
        )
        .where(Attendance.activity_id.in_(activity_ids))
        .group_by(Attendance.activity_id)
    ).all()
    att_map = {row[0]: (int(row[1]), int(row[2])) for row in att_rows}

    dist_rows = db.execute(
        select(
            DistributionRecord.activity_id,
            func.coalesce(func.sum(DistributionRecord.pads_distributed), 0),
        )
        .where(DistributionRecord.activity_id.in_(activity_ids))
        .group_by(DistributionRecord.activity_id)
    ).all()
    dist_map = {row[0]: int(row[1]) for row in dist_rows}

    ev_rows = db.execute(
        select(Evidence.activity_id, func.count(Evidence.evidence_id))
        .where(Evidence.activity_id.in_(activity_ids))
        .group_by(Evidence.activity_id)
    ).all()
    ev_map = {row[0]: int(row[1]) for row in ev_rows}
    return att_map, dist_map, ev_map


def _to_activity_response(
    act: Activity,
    att_map: dict[int, tuple[int, int]],
    dist_map: dict[int, int],
    ev_map: dict[int, int],
) -> ActivityResponse:
    logged_att, unique_ben = att_map.get(act.activity_id, (0, 0))
    effective_att = logged_att if logged_att > 0 else act.participant_count
    effective_unique = unique_ben if logged_att > 0 else act.participant_count
    pads_total = dist_map.get(act.activity_id, 0)
    return ActivityResponse(
        activity_id=act.activity_id,
        ngo_id=act.ngo_id,
        created_by=act.created_by,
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
        participant_count=effective_att,
        pads_distributed_planned=act.pads_distributed_planned,
        logged_attendance_total=logged_att,
        unique_beneficiaries_total=effective_unique,
        pads_distributed_total=pads_total,
        evidence_count=ev_map.get(act.activity_id, 0),
        notes=act.notes,
        status=act.status,
        rejection_reason=act.rejection_reason,
        submitted_at=act.submitted_at,
        created_at=act.created_at,
        updated_at=act.updated_at,
    )


@router.get("/dashboard", response_model=NgoDashboardResponse)
def get_ngo_dashboard(
    actor: AuthenticatedActor = Depends(require_ngo_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> NgoDashboardResponse:
    """Compute NGO dashboard statistics from femsense_welfare MySQL records."""
    assert actor.ngo_id is not None
    activities = list(
        welfare_db.scalars(
            select(Activity)
            .where(Activity.ngo_id == actor.ngo_id)
            .order_by(Activity.event_date.desc(), Activity.activity_id.desc())
        )
    )
    act_ids = [a.activity_id for a in activities]
    att_map, dist_map, ev_map = _activity_aggregates(welfare_db, act_ids)

    responses = [_to_activity_response(a, att_map, dist_map, ev_map) for a in activities]
    draft_count = sum(1 for a in activities if a.status == "DRAFT")
    pending_count = sum(1 for a in activities if a.status == "PENDING")
    approved_count = sum(1 for a in activities if a.status == "APPROVED")
    rejected_count = sum(1 for a in activities if a.status == "REJECTED")

    total_att = sum(r.participant_count for r in responses)
    total_unique = sum(r.unique_beneficiaries_total for r in responses)
    total_pads = sum(r.pads_distributed_total for r in responses)

    # Monthly trend grouping
    trend_buckets: dict[str, list[int]] = {}
    for r in reversed(responses):
        month_key = r.event_date.strftime("%Y-%m")
        if month_key not in trend_buckets:
            trend_buckets[month_key] = [0, 0, 0]
        trend_buckets[month_key][0] += 1
        trend_buckets[month_key][1] += r.participant_count
        trend_buckets[month_key][2] += r.pads_distributed_total

    trends = [
        NgoTrendPoint(
            period=period,
            activities_count=vals[0],
            attendances_count=vals[1],
            pads_distributed=vals[2],
        )
        for period, vals in trend_buckets.items()
    ]

    return NgoDashboardResponse(
        ngo_name=actor.ngo_name or "NGO Organization",
        total_activities=len(activities),
        draft_activities=draft_count,
        pending_activities=pending_count,
        approved_activities=approved_count,
        rejected_activities=rejected_count,
        total_participant_attendances=total_att,
        total_unique_beneficiaries=total_unique,
        total_sanitary_pads_distributed=total_pads,
        recent_activities=responses[:10],
        activity_trends=trends,
    )


@router.get("/profile", response_model=NgoProfileResponse)
def get_ngo_profile(
    actor: AuthenticatedActor = Depends(require_ngo_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> NgoProfileResponse:
    """Return NGO organization details and active worker metadata."""
    assert actor.ngo_id is not None
    ngo = welfare_db.get(NgoProfile, actor.ngo_id)
    account = welfare_db.get(NgoAccount, actor.id)
    if ngo is None or account is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NGO profile not found.")
    return NgoProfileResponse(
        ngo_id=ngo.ngo_id,
        ngo_name=ngo.ngo_name,
        registration_number=ngo.registration_number,
        email=ngo.email,
        phone=ngo.phone,
        state=ngo.state,
        district=ngo.district,
        address=ngo.address,
        verification_status=ngo.verification_status,
        worker_name=account.full_name,
        worker_email=account.email,
    )


@router.post("/events", response_model=ActivityResponse, status_code=status.HTTP_201_CREATED)
def create_ngo_event(
    payload: ActivityCreate,
    actor: AuthenticatedActor = Depends(require_ngo_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> ActivityResponse:
    """Create a new NGO welfare activity draft."""
    assert actor.ngo_id is not None
    activity = Activity(
        ngo_id=actor.ngo_id,
        created_by=actor.id,
        event_title=payload.event_title.strip(),
        activity_type=payload.activity_type,
        description=payload.description.strip(),
        event_date=payload.event_date,
        event_time=payload.event_time,
        state=payload.state.strip(),
        district=payload.district.strip(),
        city_or_village=payload.city_or_village.strip(),
        venue=payload.venue.strip(),
        latitude=payload.latitude,
        longitude=payload.longitude,
        location_source=payload.location_source,
        gps_accuracy=payload.gps_accuracy,
        participant_count=payload.participant_count,
        pads_distributed_planned=payload.pads_distributed_planned,
        notes=payload.notes,
        status="DRAFT",
    )
    welfare_db.add(activity)
    welfare_db.flush()
    log_welfare_event(
        welfare_db,
        actor_role="NGO",
        actor_id=actor.id,
        action="ACTIVITY_CREATED",
        resource_type="activity",
        resource_id=str(activity.activity_id),
        details=f"status=DRAFT; district={activity.district}",
    )
    welfare_db.commit()
    welfare_db.refresh(activity)
    return _to_activity_response(activity, {}, {}, {})


@router.get("/events", response_model=list[ActivityResponse])
def list_ngo_events(
    status_filter: str | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    actor: AuthenticatedActor = Depends(require_ngo_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> list[ActivityResponse]:
    """List activities belonging strictly to the authenticated NGO."""
    assert actor.ngo_id is not None
    stmt = select(Activity).where(Activity.ngo_id == actor.ngo_id)
    if status_filter and status_filter in ("DRAFT", "PENDING", "APPROVED", "REJECTED"):
        stmt = stmt.where(Activity.status == status_filter)
    if search and search.strip():
        like_term = f"%{search.strip()}%"
        stmt = stmt.where(
            Activity.event_title.ilike(like_term)
            | Activity.district.ilike(like_term)
            | Activity.city_or_village.ilike(like_term)
        )
    stmt = stmt.order_by(Activity.event_date.desc(), Activity.activity_id.desc()).offset(offset).limit(limit)
    rows = list(welfare_db.scalars(stmt))
    att_map, dist_map, ev_map = _activity_aggregates(welfare_db, [r.activity_id for r in rows])
    return [_to_activity_response(r, att_map, dist_map, ev_map) for r in rows]


@router.get("/events/{activity_id}", response_model=ActivityDetailResponse)
def get_ngo_event_detail(
    activity_id: int,
    actor: AuthenticatedActor = Depends(require_ngo_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> ActivityDetailResponse:
    """Fetch complete details for an owning NGO's activity."""
    assert actor.ngo_id is not None
    act = _get_owned_activity(welfare_db, activity_id, actor.ngo_id)
    att_map, dist_map, ev_map = _activity_aggregates(welfare_db, [act.activity_id])
    base = _to_activity_response(act, att_map, dist_map, ev_map)

    attendance_rows = list(
        welfare_db.scalars(
            select(Attendance)
            .where(Attendance.activity_id == act.activity_id)
            .order_by(Attendance.attendance_id.desc())
        )
    )
    dist_rows = list(
        welfare_db.scalars(
            select(DistributionRecord)
            .where(DistributionRecord.activity_id == act.activity_id)
            .order_by(DistributionRecord.distribution_id.desc())
        )
    )
    ev_rows = list(
        welfare_db.scalars(
            select(Evidence)
            .where(Evidence.activity_id == act.activity_id)
            .order_by(Evidence.evidence_id.desc())
        )
    )
    ver_rows = list(
        welfare_db.scalars(
            select(VerificationLog)
            .where(VerificationLog.activity_id == act.activity_id)
            .order_by(VerificationLog.verified_at.desc())
        )
    )

    return ActivityDetailResponse(
        **base.model_dump(),
        attendance_records=[
            AttendanceResponse(
                attendance_id=r.attendance_id,
                activity_id=r.activity_id,
                attendees_recorded=r.attendees_recorded,
                is_unique_beneficiary=r.is_unique_beneficiary,
                is_minor_group=r.is_minor_group,
                participant_name=r.participant_name,
                phone_number=r.phone_number,
                photograph_url=r.photograph_url,
                consent_status=r.consent_status,
                attendance_date=r.attendance_date,
                created_at=r.created_at,
            )
            for r in attendance_rows
        ],
        distribution_records=[
            DistributionResponse(
                distribution_id=d.distribution_id,
                activity_id=d.activity_id,
                pads_distributed=d.pads_distributed,
                participant_count=d.participant_count,
                distribution_date=d.distribution_date,
                notes=d.notes,
                created_at=d.created_at,
            )
            for d in dist_rows
        ],
        evidence_items=[
            EvidenceResponse(
                evidence_id=e.evidence_id,
                activity_id=e.activity_id,
                file_name=e.file_name,
                file_type=e.file_type,
                file_size=e.file_size,
                captured_at=e.captured_at,
                uploaded_at=e.uploaded_at,
                download_url=f"/api/ngo/evidence/{e.evidence_id}/file",
            )
            for e in ev_rows
        ],
        verification_logs=[
            VerificationLogResponse(
                verification_id=v.verification_id,
                activity_id=v.activity_id,
                government_id=v.government_id,
                previous_status=v.previous_status,
                updated_status=v.updated_status,
                remarks=v.remarks,
                verified_at=v.verified_at,
            )
            for v in ver_rows
        ],
    )


@router.put("/events/{activity_id}", response_model=ActivityResponse)
def update_ngo_event(
    activity_id: int,
    payload: ActivityUpdate,
    actor: AuthenticatedActor = Depends(require_ngo_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> ActivityResponse:
    """Update a DRAFT or REJECTED NGO activity; APPROVED and PENDING records are immutable."""
    assert actor.ngo_id is not None
    act = _get_owned_activity(welfare_db, activity_id, actor.ngo_id)
    _ensure_editable(act)

    act.event_title = payload.event_title.strip()
    act.activity_type = payload.activity_type
    act.description = payload.description.strip()
    act.event_date = payload.event_date
    act.event_time = payload.event_time
    act.state = payload.state.strip()
    act.district = payload.district.strip()
    act.city_or_village = payload.city_or_village.strip()
    act.venue = payload.venue.strip()
    act.latitude = payload.latitude
    act.longitude = payload.longitude
    act.location_source = payload.location_source
    act.gps_accuracy = payload.gps_accuracy
    act.participant_count = payload.participant_count
    act.pads_distributed_planned = payload.pads_distributed_planned
    act.notes = payload.notes

    log_welfare_event(
        welfare_db,
        actor_role="NGO",
        actor_id=actor.id,
        action="ACTIVITY_UPDATED",
        resource_type="activity",
        resource_id=str(act.activity_id),
    )
    welfare_db.commit()
    welfare_db.refresh(act)
    att_map, dist_map, ev_map = _activity_aggregates(welfare_db, [act.activity_id])
    return _to_activity_response(act, att_map, dist_map, ev_map)


@router.post("/events/{activity_id}/attendance", response_model=AttendanceResponse, status_code=status.HTTP_201_CREATED)
def add_attendance(
    activity_id: int,
    payload: AttendanceCreate,
    actor: AuthenticatedActor = Depends(require_ngo_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> AttendanceResponse:
    """Record attendance for a DRAFT or REJECTED NGO activity."""
    assert actor.ngo_id is not None
    act = _get_owned_activity(welfare_db, activity_id, actor.ngo_id)
    _ensure_editable(act)

    row = Attendance(
        activity_id=act.activity_id,
        attendees_recorded=payload.attendees_recorded,
        is_unique_beneficiary=payload.is_unique_beneficiary,
        is_minor_group=payload.is_minor_group,
        participant_name=payload.participant_name.strip() if payload.participant_name else None,
        phone_number=payload.phone_number.strip() if payload.phone_number else None,
        photograph_url=payload.photograph_url.strip() if payload.photograph_url else None,
        consent_status=payload.consent_status,
        attendance_date=payload.attendance_date,
    )
    welfare_db.add(row)
    welfare_db.flush()

    total_att = int(
        welfare_db.scalar(
            select(func.coalesce(func.sum(Attendance.attendees_recorded), 0)).where(
                Attendance.activity_id == act.activity_id
            )
        )
        or 0
    )
    act.participant_count = max(act.participant_count, total_att)
    welfare_db.commit()
    welfare_db.refresh(row)

    return AttendanceResponse(
        attendance_id=row.attendance_id,
        activity_id=row.activity_id,
        attendees_recorded=row.attendees_recorded,
        is_unique_beneficiary=row.is_unique_beneficiary,
        is_minor_group=row.is_minor_group,
        participant_name=row.participant_name,
        phone_number=row.phone_number,
        photograph_url=row.photograph_url,
        consent_status=row.consent_status,
        attendance_date=row.attendance_date,
        created_at=row.created_at,
    )


@router.put("/events/{activity_id}/attendance/{attendance_id}", response_model=AttendanceResponse)
def update_attendance(
    activity_id: int,
    attendance_id: int,
    payload: AttendanceCreate,
    actor: AuthenticatedActor = Depends(require_ngo_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> AttendanceResponse:
    """Edit an attendance entry before activity submission."""
    assert actor.ngo_id is not None
    act = _get_owned_activity(welfare_db, activity_id, actor.ngo_id)
    _ensure_editable(act)

    row = welfare_db.get(Attendance, attendance_id)
    if row is None or row.activity_id != act.activity_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Attendance record not found.")

    row.attendees_recorded = payload.attendees_recorded
    row.is_unique_beneficiary = payload.is_unique_beneficiary
    row.is_minor_group = payload.is_minor_group
    row.participant_name = payload.participant_name.strip() if payload.participant_name else None
    row.phone_number = payload.phone_number.strip() if payload.phone_number else None
    row.photograph_url = payload.photograph_url.strip() if payload.photograph_url else None
    row.consent_status = payload.consent_status
    row.attendance_date = payload.attendance_date

    welfare_db.flush()
    total_att = int(
        welfare_db.scalar(
            select(func.coalesce(func.sum(Attendance.attendees_recorded), 0)).where(
                Attendance.activity_id == act.activity_id
            )
        )
        or 0
    )
    act.participant_count = total_att
    welfare_db.commit()
    welfare_db.refresh(row)
    return AttendanceResponse(
        attendance_id=row.attendance_id,
        activity_id=row.activity_id,
        attendees_recorded=row.attendees_recorded,
        is_unique_beneficiary=row.is_unique_beneficiary,
        is_minor_group=row.is_minor_group,
        participant_name=row.participant_name,
        phone_number=row.phone_number,
        photograph_url=row.photograph_url,
        consent_status=row.consent_status,
        attendance_date=row.attendance_date,
        created_at=row.created_at,
    )


@router.delete("/events/{activity_id}/attendance/{attendance_id}", response_model=MessageResponse)
def delete_attendance(
    activity_id: int,
    attendance_id: int,
    actor: AuthenticatedActor = Depends(require_ngo_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> MessageResponse:
    """Delete an attendance entry before activity submission."""
    assert actor.ngo_id is not None
    act = _get_owned_activity(welfare_db, activity_id, actor.ngo_id)
    _ensure_editable(act)

    row = welfare_db.get(Attendance, attendance_id)
    if row is None or row.activity_id != act.activity_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Attendance record not found.")

    welfare_db.delete(row)
    welfare_db.flush()
    total_att = int(
        welfare_db.scalar(
            select(func.coalesce(func.sum(Attendance.attendees_recorded), 0)).where(
                Attendance.activity_id == act.activity_id
            )
        )
        or 0
    )
    act.participant_count = total_att
    welfare_db.commit()
    return MessageResponse(message="Attendance record removed.")


@router.post(
    "/events/{activity_id}/distribution",
    response_model=DistributionResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_distribution(
    activity_id: int,
    payload: DistributionCreate,
    actor: AuthenticatedActor = Depends(require_ngo_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> DistributionResponse:
    """Record sanitary pad distribution while preventing exact duplicate distribution logs."""
    assert actor.ngo_id is not None
    act = _get_owned_activity(welfare_db, activity_id, actor.ngo_id)
    _ensure_editable(act)

    duplicate = welfare_db.scalar(
        select(DistributionRecord).where(
            DistributionRecord.activity_id == act.activity_id,
            DistributionRecord.distribution_date == payload.distribution_date,
            DistributionRecord.pads_distributed == payload.pads_distributed,
            DistributionRecord.participant_count == payload.participant_count,
        )
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An identical distribution record already exists for this activity and date.",
        )

    rec = DistributionRecord(
        activity_id=act.activity_id,
        pads_distributed=payload.pads_distributed,
        participant_count=payload.participant_count,
        distribution_date=payload.distribution_date,
        notes=payload.notes,
    )
    welfare_db.add(rec)
    log_welfare_event(
        welfare_db,
        actor_role="NGO",
        actor_id=actor.id,
        action="DISTRIBUTION_RECORDED",
        resource_type="activity",
        resource_id=str(act.activity_id),
        details=f"pads={payload.pads_distributed}; participants={payload.participant_count}",
    )
    welfare_db.commit()
    welfare_db.refresh(rec)
    return DistributionResponse(
        distribution_id=rec.distribution_id,
        activity_id=rec.activity_id,
        pads_distributed=rec.pads_distributed,
        participant_count=rec.participant_count,
        distribution_date=rec.distribution_date,
        notes=rec.notes,
        created_at=rec.created_at,
    )


@router.post("/events/{activity_id}/evidence", response_model=EvidenceResponse, status_code=status.HTTP_201_CREATED)
async def upload_evidence(
    activity_id: int,
    file: UploadFile = File(...),
    actor: AuthenticatedActor = Depends(require_ngo_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> EvidenceResponse:
    """Upload EXIF-stripped image evidence for a DRAFT or REJECTED activity."""
    assert actor.ngo_id is not None
    act = _get_owned_activity(welfare_db, activity_id, actor.ngo_id)
    _ensure_editable(act)

    orig_name, storage_key, mime_type, size_bytes = await process_and_store_evidence_image(
        file, ngo_id=actor.ngo_id, activity_id=act.activity_id
    )
    ev = Evidence(
        activity_id=act.activity_id,
        file_name=orig_name,
        file_path=storage_key,
        file_type=mime_type,
        file_size=size_bytes,
        captured_at=datetime.now(timezone.utc).replace(tzinfo=None),
    )
    welfare_db.add(ev)
    log_welfare_event(
        welfare_db,
        actor_role="NGO",
        actor_id=actor.id,
        action="EVIDENCE_UPLOADED",
        resource_type="activity",
        resource_id=str(act.activity_id),
        details=f"mime={mime_type}; size={size_bytes}",
    )
    welfare_db.commit()
    welfare_db.refresh(ev)
    return EvidenceResponse(
        evidence_id=ev.evidence_id,
        activity_id=ev.activity_id,
        file_name=ev.file_name,
        file_type=ev.file_type,
        file_size=ev.file_size,
        captured_at=ev.captured_at,
        uploaded_at=ev.uploaded_at,
        download_url=f"/api/ngo/evidence/{ev.evidence_id}/file",
    )


@router.get("/evidence/{evidence_id}/file")
def download_ngo_evidence(
    evidence_id: int,
    actor: AuthenticatedActor = Depends(require_ngo_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> Response:
    """Serve stored evidence image exclusively to owning NGO."""
    assert actor.ngo_id is not None
    ev = welfare_db.get(Evidence, evidence_id)
    if ev is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence item not found.")
    act = welfare_db.get(Activity, ev.activity_id)
    if act is None or act.ngo_id != actor.ngo_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to this evidence file.")

    content = get_storage_adapter().read_bytes(ev.file_path)
    return Response(
        content=content,
        media_type=ev.file_type,
        headers={"Content-Disposition": f'inline; filename="{ev.file_name}"'},
    )


@router.post("/events/{activity_id}/submit", response_model=ActivityResponse)
def submit_ngo_event(
    activity_id: int,
    actor: AuthenticatedActor = Depends(require_ngo_role),
    welfare_db: Session = Depends(get_welfare_db),
) -> ActivityResponse:
    """Submit a DRAFT or REJECTED activity for government verification."""
    assert actor.ngo_id is not None
    act = _get_owned_activity(welfare_db, activity_id, actor.ngo_id)
    _ensure_editable(act)

    if act.latitude is None or act.longitude is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Capture or enter latitude and longitude coordinates before submitting for verification.",
        )

    prev_status = act.status
    act.status = "PENDING"
    act.submitted_at = datetime.now(timezone.utc).replace(tzinfo=None)

    log_welfare_event(
        welfare_db,
        actor_role="NGO",
        actor_id=actor.id,
        action="ACTIVITY_SUBMITTED",
        resource_type="activity",
        resource_id=str(act.activity_id),
        details=f"{prev_status} -> PENDING",
    )
    welfare_db.commit()
    welfare_db.refresh(act)
    att_map, dist_map, ev_map = _activity_aggregates(welfare_db, [act.activity_id])
    return _to_activity_response(act, att_map, dist_map, ev_map)
