from datetime import datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models import Employee, User

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard/stats")
def dashboard_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    total_employees = db.query(Employee).count()

    active_employees = db.query(Employee).filter(
        Employee.status == "Active"
    ).count()

    inactive_employees = db.query(Employee).filter(
        Employee.status == "Inactive"
    ).count()

    recent_date = datetime.now() - timedelta(days=7)

    recently_added = db.query(Employee).filter(
        Employee.created_at >= recent_date
    ).count()

    return {
        "total_employees": total_employees,
        "active_employees": active_employees,
        "inactive_employees": inactive_employees,
        "recently_added": recently_added
    }


@router.get("/dashboard/recent-employees")
def recent_employees(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    employees = db.query(Employee).order_by(
        Employee.created_at.desc()
    ).limit(5).all()

    return [
        {
            "employee_id": employee.employee_id,
            "employee_name": employee.employee_name,
            "email": employee.email,
            "department": employee.department,
            "designation": employee.designation,
            "status": employee.status
        }
        for employee in employees
    ]


@router.get("/dashboard/department-stats")
def department_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    results = db.query(
        Employee.department,
        func.count(Employee.employee_id).label("employee_count")
    ).group_by(
        Employee.department
    ).all()

    return [
        {
            "department": department,
            "employee_count": count
        }
        for department, count in results
    ]
