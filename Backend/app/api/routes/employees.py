from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models import Attendance, Employee, User
from app.schemas import EmployeeCreate

router = APIRouter(tags=["employees"])


@router.get("/employees")
def get_employees(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    

    employees = db.query(Employee).order_by(
        Employee.employee_id.desc()
    ).all()

    return employees


@router.post("/employees")
def add_employee(
    employee_data: EmployeeCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    existing_employee = db.query(Employee).filter(
        Employee.email == employee_data.email.lower()
    ).first()

    if existing_employee:

        raise HTTPException(
            status_code=400,
            detail="Employee email already exists"
        )

    employee_values = employee_data.model_dump()

    employee_values["email"] = employee_data.email.lower()

    new_employee = Employee(**employee_values)

    try:

        db.add(new_employee)
        db.commit()
        db.refresh(new_employee)

    except IntegrityError:

        db.rollback()

        raise HTTPException(
            status_code=400,
            detail="Unable to add employee. Check the employee details."
        )

    return {
        "message": "Employee added successfully",
        "employee": new_employee
    }


@router.get("/employees/{employee_id}")
def get_employee(
    employee_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    employee = db.query(Employee).filter(
        Employee.employee_id == employee_id
    ).first()

    if not employee:

        raise HTTPException(
            status_code=404,
            detail="Employee not found"
        )

    return employee


@router.put("/employees/{employee_id}")
def update_employee(
    employee_id: int,
    employee_data: EmployeeCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    employee = db.query(Employee).filter(
        Employee.employee_id == employee_id
    ).first()

    if not employee:

        raise HTTPException(
            status_code=404,
            detail="Employee not found"
        )

    duplicate_email = db.query(Employee).filter(
        Employee.email == employee_data.email.lower(),
        Employee.employee_id != employee_id
    ).first()

    if duplicate_email:

        raise HTTPException(
            status_code=400,
            detail="Another employee already uses this email"
        )

    employee_values = employee_data.model_dump()
    employee_values["email"] = employee_data.email.lower()

    for key, value in employee_values.items():
        setattr(employee, key, value)

    try:

        db.commit()
        db.refresh(employee)

    except IntegrityError:

        db.rollback()

        raise HTTPException(
            status_code=400,
            detail="Unable to update employee"
        )

    return {
        "message": "Employee updated successfully",
        "employee": employee
    }


@router.delete("/employees/{employee_id}")
def delete_employee(
    employee_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    employee = db.query(Employee).filter(
        Employee.employee_id == employee_id
    ).first()

    if not employee:

        raise HTTPException(
            status_code=404,
            detail="Employee not found"
        )

    db.query(Attendance).filter(
        Attendance.employee_id == employee_id
    ).delete(synchronize_session=False)
    db.delete(employee)
    db.commit()

    return {
        "message": "Employee deleted successfully"
    }
