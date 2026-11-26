from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models import Attendance, Employee, User
from app.schemas import AttendanceCreate


router = APIRouter(tags=["employee reports"])


@router.get("/employees/{employee_id}/report")
def get_employee_report(
    employee_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    employee = db.query(Employee).filter(
        Employee.employee_id == employee_id
    ).first()
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    records = db.query(Attendance).filter(
        Attendance.employee_id == employee_id
    ).order_by(
        Attendance.attendance_date.desc(),
        Attendance.attendance_id.desc(),
    ).all()

    present_days = sum(record.status == "Present" for record in records)
    absent_days = sum(record.status == "Absent" for record in records)
    leave_days = sum(record.status == "Leave" for record in records)
    counted_days = present_days + absent_days
    attendance_rate = (
        round(present_days / counted_days * 100, 1)
        if counted_days
        else None
    )

    return {
        "employee": employee,
        "summary": {
            "recorded_days": len(records),
            "present_days": present_days,
            "absent_days": absent_days,
            "leave_days": leave_days,
            "attendance_rate": attendance_rate,
        },
        "attendance": records,
    }


@router.post("/employees/{employee_id}/attendance")
def save_employee_attendance(
    employee_id: int,
    attendance_data: AttendanceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    employee = db.query(Employee).filter(
        Employee.employee_id == employee_id
    ).first()
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    attendance = db.query(Attendance).filter(
        Attendance.employee_id == employee_id,
        Attendance.attendance_date == attendance_data.attendance_date,
    ).first()
    created = attendance is None

    if attendance is None:
        attendance = Attendance(employee_id=employee_id)

    for field, value in attendance_data.model_dump().items():
        setattr(attendance, field, value)

    try:
        db.add(attendance)
        db.commit()
        db.refresh(attendance)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Attendance for this date changed. Refresh the report and try again.",
        )

    return {
        "message": "Attendance recorded" if created else "Attendance updated",
        "attendance": attendance,
    }
