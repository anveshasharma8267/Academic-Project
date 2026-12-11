"""SQLAlchemy aggregation queries and formula-safe CSV generation for Government portal."""

import csv
from datetime import date
from io import StringIO

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models.welfare_models import Activity, Attendance, DistributionRecord, Evidence, NgoProfile
from app.schemas.auth import AuthenticatedActor
from app.schemas.government import (
    CategoryBreakdownItem,
    DistrictCoverageItem,
    GovActivitySummary,
    GovDashboardResponse,
    GovReportResponse,
    TrendSeriesItem,
)
from app.utils.validators import sanitize_csv_cell


def _jurisdiction_conditions(actor: AuthenticatedActor):
    conds = [
        Activity.status != "DRAFT",
        func.lower(Activity.state) == actor.assigned_state.strip().lower(),
    ]
    if actor.assigned_district and actor.assigned_district.strip():
        conds.append(func.lower(Activity.district) == actor.assigned_district.strip().lower())
    return conds


def _safe_subqueries():
    """Pre-aggregate attendance, distribution, and evidence per activity_id to prevent join double-counting."""
    att_subq = (
        select(
            Attendance.activity_id.label("activity_id"),
            func.coalesce(func.sum(Attendance.attendees_recorded), 0).label("logged_att"),
            func.coalesce(
                func.sum(case((Attendance.is_unique_beneficiary == True, Attendance.attendees_recorded), else_=0)),  # noqa: E712
                0,
            ).label("unique_att"),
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
    ev_subq = (
        select(
            Evidence.activity_id.label("activity_id"),
            func.count(Evidence.evidence_id).label("ev_count"),
        )
        .group_by(Evidence.activity_id)
        .subquery()
    )
    return att_subq, dist_subq, ev_subq


def _effective_att_expr(att_subq):
    return case(
        (func.coalesce(att_subq.c.logged_att, 0) > 0, att_subq.c.logged_att),
        else_=Activity.participant_count,
    )


def _effective_unique_expr(att_subq):
    return case(
        (func.coalesce(att_subq.c.logged_att, 0) > 0, func.coalesce(att_subq.c.unique_att, 0)),
        else_=Activity.participant_count,
    )


def query_filtered_activities(
    db: Session,
    actor: AuthenticatedActor,
    *,
    start_date: date | None = None,
    end_date: date | None = None,
    district: str | None = None,
    ngo_id: int | None = None,
    activity_type: str | None = None,
    status_filter: str | None = None,
    search: str | None = None,
    limit: int = 200,
    offset: int = 0,
) -> list[GovActivitySummary]:
    """Query submitted activities inside official's jurisdiction without join double-counting."""
    att_subq, dist_subq, ev_subq = _safe_subqueries()
    eff_att = _effective_att_expr(att_subq).label("eff_att")
    eff_unique = _effective_unique_expr(att_subq).label("eff_unique")
    pads_expr = func.coalesce(dist_subq.c.pads_total, 0).label("pads_total")
    ev_expr = func.coalesce(ev_subq.c.ev_count, 0).label("ev_count")

    stmt = (
        select(
            Activity,
            NgoProfile.ngo_name,
            eff_att,
            eff_unique,
            pads_expr,
            ev_expr,
        )
        .join(NgoProfile, NgoProfile.ngo_id == Activity.ngo_id)
        .outerjoin(att_subq, att_subq.c.activity_id == Activity.activity_id)
        .outerjoin(dist_subq, dist_subq.c.activity_id == Activity.activity_id)
        .outerjoin(ev_subq, ev_subq.c.activity_id == Activity.activity_id)
        .where(*_jurisdiction_conditions(actor))
    )

    if start_date:
        stmt = stmt.where(Activity.event_date >= start_date)
    if end_date:
        stmt = stmt.where(Activity.event_date <= end_date)
    if district and district.strip():
        stmt = stmt.where(func.lower(Activity.district) == district.strip().lower())
    if ngo_id:
        stmt = stmt.where(Activity.ngo_id == ngo_id)
    if activity_type and activity_type.strip():
        stmt = stmt.where(Activity.activity_type == activity_type.strip())
    if status_filter and status_filter in ("PENDING", "APPROVED", "REJECTED"):
        stmt = stmt.where(Activity.status == status_filter)
    if search and search.strip():
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            Activity.event_title.ilike(term)
            | NgoProfile.ngo_name.ilike(term)
            | Activity.city_or_village.ilike(term)
            | Activity.district.ilike(term)
        )

    stmt = stmt.order_by(Activity.event_date.desc(), Activity.activity_id.desc()).offset(offset).limit(limit)
    rows = db.execute(stmt).all()

    return [
        GovActivitySummary(
            activity_id=act.activity_id,
            ngo_id=act.ngo_id,
            ngo_name=ngo_name,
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
            participant_count=int(eff_att_val),
            unique_beneficiaries_total=int(eff_unique_val),
            pads_distributed_total=int(pads_val),
            evidence_count=int(ev_val),
            status=act.status,
            rejection_reason=act.rejection_reason,
            submitted_at=act.submitted_at,
        )
        for act, ngo_name, eff_att_val, eff_unique_val, pads_val, ev_val in rows
    ]


def build_government_dashboard(db: Session, actor: AuthenticatedActor) -> GovDashboardResponse:
    """Compute real SQL-aggregated dashboard stats separating approved vs unverified metrics."""
    ngo_conds = [func.lower(NgoProfile.state) == actor.assigned_state.strip().lower()]
    if actor.assigned_district and actor.assigned_district.strip():
        ngo_conds.append(func.lower(NgoProfile.district) == actor.assigned_district.strip().lower())
    total_ngos = int(db.scalar(select(func.count(NgoProfile.ngo_id)).where(*ngo_conds)) or 0)

    att_subq, dist_subq, _ = _safe_subqueries()
    eff_att = _effective_att_expr(att_subq)
    pads_expr = func.coalesce(dist_subq.c.pads_total, 0)

    agg_row = db.execute(
        select(
            func.count(Activity.activity_id),
            func.coalesce(func.sum(case((Activity.status == "APPROVED", 1), else_=0)), 0),
            func.coalesce(func.sum(case((Activity.status == "PENDING", 1), else_=0)), 0),
            func.coalesce(func.sum(case((Activity.status == "REJECTED", 1), else_=0)), 0),
            func.coalesce(func.sum(case((Activity.status == "APPROVED", eff_att), else_=0)), 0),
            func.coalesce(func.sum(case((Activity.status != "APPROVED", eff_att), else_=0)), 0),
            func.coalesce(func.sum(case((Activity.status == "APPROVED", pads_expr), else_=0)), 0),
            func.coalesce(func.sum(case((Activity.status != "APPROVED", pads_expr), else_=0)), 0),
        )
        .outerjoin(att_subq, att_subq.c.activity_id == Activity.activity_id)
        .outerjoin(dist_subq, dist_subq.c.activity_id == Activity.activity_id)
        .where(*_jurisdiction_conditions(actor))
    ).one()

    dist_rows = db.execute(
        select(
            Activity.district,
            func.count(Activity.activity_id),
            func.coalesce(func.sum(case((Activity.status == "APPROVED", 1), else_=0)), 0),
            func.coalesce(func.sum(case((Activity.status == "PENDING", 1), else_=0)), 0),
            func.coalesce(func.sum(case((Activity.status == "APPROVED", eff_att), else_=0)), 0),
            func.coalesce(func.sum(case((Activity.status == "APPROVED", pads_expr), else_=0)), 0),
        )
        .outerjoin(att_subq, att_subq.c.activity_id == Activity.activity_id)
        .outerjoin(dist_subq, dist_subq.c.activity_id == Activity.activity_id)
        .where(*_jurisdiction_conditions(actor))
        .group_by(Activity.district)
        .order_by(func.count(Activity.activity_id).desc())
    ).all()

    district_coverage = [
        DistrictCoverageItem(
            district=row[0],
            submitted_activities=int(row[1]),
            approved_activities=int(row[2]),
            pending_activities=int(row[3]),
            approved_participants=int(row[4]),
            approved_pads_distributed=int(row[5]),
        )
        for row in dist_rows
    ]

    month_expr = func.date_format(Activity.event_date, "%Y-%m")
    trend_rows = db.execute(
        select(
            month_expr.label("period"),
            func.count(Activity.activity_id),
            func.coalesce(func.sum(case((Activity.status == "APPROVED", 1), else_=0)), 0),
            func.coalesce(func.sum(eff_att), 0),
            func.coalesce(func.sum(pads_expr), 0),
        )
        .outerjoin(att_subq, att_subq.c.activity_id == Activity.activity_id)
        .outerjoin(dist_subq, dist_subq.c.activity_id == Activity.activity_id)
        .where(*_jurisdiction_conditions(actor))
        .group_by(month_expr)
        .order_by(month_expr.asc())
    ).all()

    trends = [
        TrendSeriesItem(
            period=str(r[0]),
            submitted_activities=int(r[1]),
            approved_activities=int(r[2]),
            participant_attendances=int(r[3]),
            pads_distributed=int(r[4]),
        )
        for r in trend_rows
    ]

    recent = query_filtered_activities(db, actor, limit=10, offset=0)

    return GovDashboardResponse(
        jurisdiction_state=actor.assigned_state or "",
        jurisdiction_district=actor.assigned_district,
        total_registered_ngos=total_ngos,
        total_submitted_activities=int(agg_row[0]),
        approved_activities=int(agg_row[1]),
        pending_activities=int(agg_row[2]),
        rejected_activities=int(agg_row[3]),
        approved_participant_attendances=int(agg_row[4]),
        unverified_participant_attendances=int(agg_row[5]),
        approved_sanitary_pads_distributed=int(agg_row[6]),
        unverified_sanitary_pads_distributed=int(agg_row[7]),
        district_coverage=district_coverage,
        recent_activities=recent,
        activity_trends=trends,
    )


def build_government_reports(
    db: Session,
    actor: AuthenticatedActor,
    *,
    granularity: str = "daily",
    start_date: date | None = None,
    end_date: date | None = None,
    district: str | None = None,
    ngo_id: int | None = None,
    activity_type: str | None = None,
    status_filter: str | None = None,
) -> GovReportResponse:
    """Run SQLAlchemy aggregation queries (COUNT, SUM, AVG, GROUP BY) for analytics reports."""
    att_subq, dist_subq, _ = _safe_subqueries()
    eff_att = _effective_att_expr(att_subq)
    pads_expr = func.coalesce(dist_subq.c.pads_total, 0)

    filters = list(_jurisdiction_conditions(actor))
    if start_date:
        filters.append(Activity.event_date >= start_date)
    if end_date:
        filters.append(Activity.event_date <= end_date)
    if district and district.strip():
        filters.append(func.lower(Activity.district) == district.strip().lower())
    if ngo_id:
        filters.append(Activity.ngo_id == ngo_id)
    if activity_type and activity_type.strip():
        filters.append(Activity.activity_type == activity_type.strip())
    if status_filter and status_filter in ("PENDING", "APPROVED", "REJECTED"):
        filters.append(Activity.status == status_filter)

    totals = db.execute(
        select(
            func.count(Activity.activity_id),
            func.coalesce(func.sum(case((Activity.status == "APPROVED", 1), else_=0)), 0),
            func.coalesce(func.sum(eff_att), 0),
            func.coalesce(func.avg(eff_att), 0),
            func.coalesce(func.sum(pads_expr), 0),
        )
        .outerjoin(att_subq, att_subq.c.activity_id == Activity.activity_id)
        .outerjoin(dist_subq, dist_subq.c.activity_id == Activity.activity_id)
        .where(*filters)
    ).one()

    dist_rows = db.execute(
        select(
            Activity.district,
            func.count(Activity.activity_id),
            func.coalesce(func.sum(case((Activity.status == "APPROVED", 1), else_=0)), 0),
            func.coalesce(func.sum(case((Activity.status == "PENDING", 1), else_=0)), 0),
            func.coalesce(func.sum(eff_att), 0),
            func.coalesce(func.sum(pads_expr), 0),
        )
        .outerjoin(att_subq, att_subq.c.activity_id == Activity.activity_id)
        .outerjoin(dist_subq, dist_subq.c.activity_id == Activity.activity_id)
        .where(*filters)
        .group_by(Activity.district)
        .order_by(func.count(Activity.activity_id).desc())
    ).all()

    cat_rows = db.execute(
        select(
            Activity.activity_type,
            func.count(Activity.activity_id),
            func.coalesce(func.sum(case((Activity.status == "APPROVED", 1), else_=0)), 0),
            func.coalesce(func.sum(eff_att), 0),
            func.coalesce(func.sum(pads_expr), 0),
        )
        .outerjoin(att_subq, att_subq.c.activity_id == Activity.activity_id)
        .outerjoin(dist_subq, dist_subq.c.activity_id == Activity.activity_id)
        .where(*filters)
        .group_by(Activity.activity_type)
        .order_by(func.count(Activity.activity_id).desc())
    ).all()

    if granularity == "weekly":
        bucket_expr = func.date_format(Activity.event_date, "%x-W%v")
    elif granularity == "monthly":
        bucket_expr = func.date_format(Activity.event_date, "%Y-%m")
    else:
        granularity = "daily"
        bucket_expr = func.date_format(Activity.event_date, "%Y-%m-%d")

    timeline_rows = db.execute(
        select(
            bucket_expr.label("bucket"),
            func.count(Activity.activity_id),
            func.coalesce(func.sum(case((Activity.status == "APPROVED", 1), else_=0)), 0),
            func.coalesce(func.sum(eff_att), 0),
            func.coalesce(func.sum(pads_expr), 0),
        )
        .outerjoin(att_subq, att_subq.c.activity_id == Activity.activity_id)
        .outerjoin(dist_subq, dist_subq.c.activity_id == Activity.activity_id)
        .where(*filters)
        .group_by(bucket_expr)
        .order_by(bucket_expr.asc())
    ).all()

    detailed_rows = query_filtered_activities(
        db,
        actor,
        start_date=start_date,
        end_date=end_date,
        district=district,
        ngo_id=ngo_id,
        activity_type=activity_type,
        status_filter=status_filter,
        limit=500,
    )

    return GovReportResponse(
        granularity=granularity,
        total_activities=int(totals[0]),
        approved_activities=int(totals[1]),
        total_participants=int(totals[2]),
        average_participants_per_activity=round(float(totals[3] or 0.0), 1),
        total_pads_distributed=int(totals[4]),
        by_district=[
            DistrictCoverageItem(
                district=r[0],
                submitted_activities=int(r[1]),
                approved_activities=int(r[2]),
                pending_activities=int(r[3]),
                approved_participants=int(r[4]),
                approved_pads_distributed=int(r[5]),
            )
            for r in dist_rows
        ],
        by_category=[
            CategoryBreakdownItem(
                activity_type=r[0],
                total_activities=int(r[1]),
                approved_activities=int(r[2]),
                total_participants=int(r[3]),
                total_pads_distributed=int(r[4]),
            )
            for r in cat_rows
        ],
        timeline=[
            TrendSeriesItem(
                period=str(r[0]),
                submitted_activities=int(r[1]),
                approved_activities=int(r[2]),
                participant_attendances=int(r[3]),
                pads_distributed=int(r[4]),
            )
            for r in timeline_rows
        ],
        rows=detailed_rows,
    )


def generate_safe_csv(rows: list[GovActivitySummary]) -> str:
    """Serialize filtered government reports to CSV with spreadsheet formula-injection protection."""
    buf = StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "NGO Name",
            "Event Title",
            "Event Type",
            "Event Date",
            "State",
            "District",
            "Location",
            "Participant Count",
            "Pads Distributed",
            "Verification Status",
        ]
    )
    for r in rows:
        location_label = f"{r.city_or_village}, {r.venue}"
        writer.writerow(
            [
                sanitize_csv_cell(r.ngo_name),
                sanitize_csv_cell(r.event_title),
                sanitize_csv_cell(r.activity_type),
                sanitize_csv_cell(r.event_date.isoformat()),
                sanitize_csv_cell(r.state),
                sanitize_csv_cell(r.district),
                sanitize_csv_cell(location_label),
                r.participant_count,
                r.pads_distributed_total,
                sanitize_csv_cell(r.status),
            ]
        )
    return buf.getvalue()
