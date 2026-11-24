from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query
from psycopg.types.range import Range
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, require_admin
from app.config import BUSINESS_TZ
from app.db import get_db
from app.models import Booking, DiningTable, Order, Restaurant, User
from app.routers.orders import build_order_from_items
from app.schemas import BookingCreate, BookingOut, TableLayoutUpdate, TableStatusOut

router = APIRouter(tags=["bookings"])
TZ = ZoneInfo(BUSINESS_TZ)


def _validate_slot(start_time: datetime, duration_minutes: int) -> tuple[datetime, datetime]:
    if start_time.tzinfo is None:
        local_start = start_time.replace(tzinfo=TZ)
    else:
        local_start = start_time.astimezone(TZ)

    if local_start.minute not in (0, 30) or local_start.second != 0 or local_start.microsecond != 0:
        raise HTTPException(
            status_code=422, detail="Booking start_time must align to 30-minute intervals"
        )

    local_end = local_start + timedelta(minutes=duration_minutes)
    open_dt = local_start.replace(hour=11, minute=0, second=0, microsecond=0)
    close_dt = local_start.replace(hour=22, minute=0, second=0, microsecond=0)

    if local_start < open_dt or local_end > close_dt or local_end.date() != local_start.date():
        raise HTTPException(
            status_code=422,
            detail="Bookings must fall within opening hours (11:00–22:00 IST)",
        )
    return local_start, local_end


def _serialize_booking(b: Booking, preorder_order_id: int | None = None) -> BookingOut:
    restro_id = b.table.restaurant_id if b.table else 0
    restro_name = b.table.restaurant.name if (b.table and b.table.restaurant) else ""
    return BookingOut(
        id=b.id,
        restaurant_id=restro_id,
        restaurant_name=restro_name,
        table_id=b.table_id,
        table_label=b.table.label if b.table else f"T{b.table_id}",
        party_size=b.party_size,
        start_time=b.slot_range.lower,
        end_time=b.slot_range.upper,
        status=b.status,
        preorder_order_id=preorder_order_id,
    )


@router.get("/api/bookings/tables", response_model=list[TableStatusOut])
def get_tables_availability(
    restaurant_id: int | None = Query(default=None),
    start: datetime | None = Query(default=None),
    duration: int = Query(default=60),
    party_size: int = Query(default=2, ge=1, le=20),
    db: Session = Depends(get_db),
):
    if restaurant_id is None:
        first_r = db.scalar(select(Restaurant.id).where(Restaurant.is_active.is_(True)).order_by(Restaurant.id))
        restaurant_id = first_r

    tables = db.scalars(
        select(DiningTable)
        .where(DiningTable.is_active.is_(True), DiningTable.restaurant_id == restaurant_id)
        .order_by(DiningTable.label)
    ).all()

    booked_table_ids: set[int] = set()
    if start is not None and tables:
        if duration not in (60, 90):
            raise HTTPException(status_code=422, detail="duration must be 60 or 90")
        local_start, local_end = _validate_slot(start, duration)
        slot = Range(local_start, local_end, "[)")
        table_ids = [t.id for t in tables]
        booked_table_ids = set(
            db.scalars(
                select(Booking.table_id).where(
                    Booking.status == "confirmed",
                    Booking.table_id.in_(table_ids),
                    Booking.slot_range.op("&&")(slot),
                )
            ).all()
        )

    out: list[TableStatusOut] = []
    for t in tables:
        if t.id in booked_table_ids:
            st = "booked"
        elif t.capacity < party_size:
            st = "too_small"
        else:
            st = "available"
        out.append(
            TableStatusOut(
                id=t.id,
                restaurant_id=t.restaurant_id,
                label=t.label,
                capacity=t.capacity,
                x=t.x,
                y=t.y,
                width=t.width,
                height=t.height,
                status=st,  # type: ignore[arg-type]
            )
        )
    return out


@router.put("/api/admin/tables/layout", response_model=list[TableStatusOut])
def update_table_layout(
    payload: TableLayoutUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if admin.restaurant_id is None:
        raise HTTPException(status_code=403, detail="Admin has no assigned restaurant")

    existing_tables = db.scalars(
        select(DiningTable).where(DiningTable.restaurant_id == admin.restaurant_id)
    ).all()
    existing_by_id = {t.id: t for t in existing_tables}
    kept_ids: set[int] = set()

    for item in payload.tables:
        if item.id is not None:
            table = db.get(DiningTable, item.id)
            if not table:
                raise HTTPException(status_code=404, detail=f"Table {item.id} not found")
            if table.restaurant_id != admin.restaurant_id:
                raise HTTPException(
                    status_code=403, detail="Cannot edit tables belonging to another restaurant"
                )
            table.label = item.label.strip()
            table.capacity = item.capacity
            table.x = item.x
            table.y = item.y
            table.width = item.width
            table.height = item.height
            table.is_active = True
            kept_ids.add(table.id)
        else:
            new_t = DiningTable(
                restaurant_id=admin.restaurant_id,
                label=item.label.strip(),
                capacity=item.capacity,
                x=item.x,
                y=item.y,
                width=item.width,
                height=item.height,
                is_active=True,
            )
            db.add(new_t)
            db.flush()
            kept_ids.add(new_t.id)

    # Soft-deactivate removed tables so historical bookings stay intact
    for tid, t in existing_by_id.items():
        if tid not in kept_ids:
            t.is_active = False

    if payload.floor_plan_elements is not None:
        restro = db.get(Restaurant, admin.restaurant_id)
        if restro:
            restro.floor_plan_elements = [
                el.model_dump() for el in payload.floor_plan_elements
            ]

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Duplicate table label in this restaurant")

    tables = db.scalars(
        select(DiningTable)
        .where(DiningTable.is_active.is_(True), DiningTable.restaurant_id == admin.restaurant_id)
        .order_by(DiningTable.label)
    ).all()
    return [
        TableStatusOut(
            id=t.id,
            restaurant_id=t.restaurant_id,
            label=t.label,
            capacity=t.capacity,
            x=t.x,
            y=t.y,
            width=t.width,
            height=t.height,
            status="available",
        )
        for t in tables
    ]


@router.post("/api/bookings", response_model=BookingOut, status_code=201)
def create_booking(
    payload: BookingCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    table = db.scalar(
        select(DiningTable)
        .where(DiningTable.id == payload.table_id)
        .options(joinedload(DiningTable.restaurant))
    )
    if not table or not table.is_active:
        raise HTTPException(status_code=404, detail="Table not found")
    if payload.party_size > table.capacity:
        raise HTTPException(
            status_code=422,
            detail=f"Party size {payload.party_size} exceeds table capacity {table.capacity}",
        )

    local_start, local_end = _validate_slot(payload.start_time, payload.duration_minutes)
    booking = Booking(
        table_id=table.id,
        user_id=user.id,
        party_size=payload.party_size,
        slot_range=Range(local_start, local_end, "[)"),
        status="confirmed",
    )
    db.add(booking)
    try:
        db.flush()
        preorder_id = None
        if payload.preorder_items:
            order = build_order_from_items(
                db,
                user.id,
                payload.preorder_items,
                booking_id=booking.id,
                expected_restaurant_id=table.restaurant_id,
            )
            db.flush()
            preorder_id = order.id
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if getattr(exc.orig, "sqlstate", None) == "23P01":
            raise HTTPException(
                status_code=409,
                detail="Table was just booked for an overlapping time slot.",
            )
        raise

    db.refresh(booking)
    booking.table = table
    return _serialize_booking(booking, preorder_order_id=preorder_id)


@router.get("/api/bookings/mine", response_model=list[BookingOut])
def my_bookings(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    bookings = (
        db.scalars(
            select(Booking)
            .where(Booking.user_id == user.id)
            .options(joinedload(Booking.table).joinedload(DiningTable.restaurant))
            .order_by(Booking.created_at.desc())
        )
        .unique()
        .all()
    )
    booking_ids = [b.id for b in bookings]
    order_by_booking: dict[int, int] = {}
    if booking_ids:
        for order_id, b_id in db.execute(
            select(Order.id, Order.booking_id).where(Order.booking_id.in_(booking_ids))
        ):
            if b_id is not None:
                order_by_booking[b_id] = order_id
    return [_serialize_booking(b, order_by_booking.get(b.id)) for b in bookings]


@router.post("/api/bookings/{booking_id}/cancel", response_model=BookingOut)
def cancel_booking(
    booking_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.scalar(
        select(Booking)
        .where(Booking.id == booking_id)
        .options(joinedload(Booking.table).joinedload(DiningTable.restaurant))
    )
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    is_owner = booking.user_id == user.id
    is_restro_admin = user.role == "admin" and user.restaurant_id == booking.table.restaurant_id
    if not (is_owner or is_restro_admin):
        raise HTTPException(status_code=403, detail="Not allowed to cancel this booking")
    booking.status = "cancelled"
    db.commit()
    db.refresh(booking)
    return _serialize_booking(booking)
